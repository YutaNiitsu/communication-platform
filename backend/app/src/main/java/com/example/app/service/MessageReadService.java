package com.example.app.service;

import com.example.app.exception.*;
import com.example.app.security.AuthUtil;
import com.example.app.websocket.WebSocketEventPublisher;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MessageReadService {
    private final JdbcTemplate db;
    private final AuthUtil auth;
    private final WebSocketEventPublisher events;

    public record State(String channelId,String lastReadMessageId,String firstUnreadId,
                        boolean hasUnread,boolean hasMention,boolean hasReply,String version) {}
    public record Views(String requestId,List<String> viewedIds,String baseVersion) {}

    public long user(HttpServletRequest request) {
        return auth.getUserFromToken(auth.getTokenFromCookie(request)).getId();
    }

    public void requireMember(long u,long c) {
        if (!Boolean.TRUE.equals(db.queryForObject("""
            select exists(select from channel_members cm join channels ch on ch.id=cm.channel_id
            where cm.user_id=? and cm.channel_id=? and ch.status<>2)
            """,Boolean.class,u,c))) throw new ForbiddenException("Membership required");
    }

    public List<State> states(long u,Long c) {
        var rows=db.query("select * from read_states where user_id=? and channel_id=coalesce(?::bigint,channel_id)",
            (r,i)->new State(r.getString("channel_id"),r.getString("last_read_message_id"),
                r.getString("first_unread_id"),r.getBoolean("has_unread"),r.getBoolean("has_mention"),
                r.getBoolean("has_reply"),r.getString("version")),u,c);
        if(c!=null && rows.isEmpty()) throw new ForbiddenException("Membership required");
        return rows;
    }

    public void lockChannel(long c) {
        db.queryForObject("select id from channels where id=? for update",Long.class,c);
    }

    public void afterCommit(Runnable task) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            @Override public void afterCommit(){ task.run(); }
        });
    }

    private State advance(long u,long c) {
        db.queryForList("select advance_read(?,?)",u,c);
        var state=states(u,c).get(0);
        afterCommit(()->events.sendReadState(u,state));
        return state;
    }

    // The unique key and the prefix check also cover retries after compaction.
    @Transactional
    public State confirm(long u,long c,Views body) {
        if(body.viewedIds()==null || body.viewedIds().isEmpty() || body.viewedIds().size()>100
                || body.requestId()==null || body.requestId().isBlank())
            throw new BadRequestException("Expected 1-100 viewedIds and requestId");
        lockChannel(c);
        requireMember(u,c);
        long pos=db.queryForObject("""
            select last_read_seq from message_reads where user_id=? and channel_id=? for update
            """,Long.class,u,c);
        int added=0;
        for(String raw:new HashSet<>(body.viewedIds())){
            long id;
            try { id=Long.parseLong(raw); }
            catch(NumberFormatException e){ throw new BadRequestException("Invalid ID"); }
            var authors=db.queryForList("select user_id from messages where id=? and channel_id=? and status<>2",
                Long.class,id,c);
            if(authors.isEmpty()) throw new ConflictException("Refresh messages");
            if(id>pos && authors.get(0)!=u)
                added+=db.update("insert into message_views values(?,?,?) on conflict do nothing",u,c,id);
        }
        return added>0 ? advance(u,c) : states(u,c).get(0);
    }

    public void changed(long c,long author,long id) {
        for(Long u:db.queryForList("""
            select r.user_id from message_reads r join channel_members cm using(user_id,channel_id)
            join channels ch on ch.id=r.channel_id where r.channel_id=? and r.user_id<>?
            and r.last_read_seq<? and ch.status<>2 order by r.user_id
            """,Long.class,c,author,id)) advance(u,c);
    }
}
