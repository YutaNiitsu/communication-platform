package com.example.app.service;

import com.example.app.exception.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named="THREAD_TEST_DB",matches="jdbc:postgresql://127[.]0[.]0[.]1:.*")
class NotificationContextTest {
    @Test void onlyMembersReceiveActiveTargets(){
        var source=new DriverManagerDataSource(System.getenv("THREAD_TEST_DB"),"postgres","");
        var db=new JdbcTemplate(source);
        var service=new MessageReadService(db,null,null);
        new TransactionTemplate(new DataSourceTransactionManager(source)).executeWithoutResult(tx->{
            tx.setRollbackOnly();
            long c=db.queryForObject("insert into channels(name) values ('notify-'||gen_random_uuid()) returning id",Long.class);
            db.update("insert into channel_members(channel_id,user_id) values (?,1),(?,2)",c,c);
            var sql="insert into messages(channel_id,user_id,reply_to_message_id,content,request_id) values (?,?,?,'test',gen_random_uuid()::text) returning id";
            long a=db.queryForObject(sql,Long.class,c,1,null);
            long b=db.queryForObject(sql,Long.class,c,2,a);
            assertEquals(List.of(1L),service.directRecipients(c,b));
            assertFalse(service.notice(1,c,b).mentioned());
            db.update("insert into message_mentions(message_id,mentioned_user_id) values (?,1),(?,3)",b,b);
            var ctx=service.notice(1,c,b);
            assertTrue(ctx.mentioned());
            assertEquals(1L,ctx.parentAuthor());
            assertEquals(2L,ctx.author());
            assertEquals(List.of(1L),service.directRecipients(c,b));
            assertThrows(ForbiddenException.class,()->service.notice(3,c,b));
            db.update("update messages set status=2 where id=?",b);
            assertThrows(NotFoundException.class,()->service.notice(1,c,b));
            assertTrue(service.directRecipients(c,b).isEmpty());
        });
    }
}
