package com.example.app.service;

import com.example.app.exception.ConflictException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named="THREAD_TEST_DB", matches="jdbc:postgresql://127[.]0[.]0[.]1:.*")
class ThreadReadTest {
    @Test void preservesGapsAndIsolatesThreads() {
        var source=new DriverManagerDataSource(System.getenv("THREAD_TEST_DB"),"postgres","");
        var db=new JdbcTemplate(source);
        var service=new MessageReadService(db,null,null);
        new TransactionTemplate(new DataSourceTransactionManager(source)).executeWithoutResult(tx->{
            tx.setRollbackOnly();
            long c=db.queryForObject("insert into channels(name) values ('thread-'||gen_random_uuid()) returning id",Long.class);
            db.update("insert into channel_members(channel_id,user_id) values (?,1)",c);
            var sql="insert into messages(channel_id,user_id,reply_to_message_id,content,request_id) values (?,?,?,'test',gen_random_uuid()::text) returning id";
            long a=db.queryForObject(sql,Long.class,c,1,null);
            long b=db.queryForObject(sql,Long.class,c,1,null);
            long main=db.queryForObject(sql,Long.class,c,2,null);
            String first=db.queryForObject(sql,String.class,c,2,a);
            String other=db.queryForObject(sql,String.class,c,2,b);
            String last=db.queryForObject(sql,String.class,c,2,a);
            assertEquals(List.of(first,last),service.thread(1,c,a).unreadIds());
            assertThrows(ConflictException.class,()->service.confirm(1,c,
                    new MessageReadService.Views("skip",List.of(last),"0",a)));
            assertThrows(ConflictException.class,()->service.confirm(1,c,
                    new MessageReadService.Views("bypass",List.of(first),"0",null)));
            var red=service.confirm(1,c,new MessageReadService.Views("a",List.of(first,last),"0",a));
            assertTrue(red.hasReply());
            assertEquals(List.of(),service.thread(1,c,a).unreadIds());
            assertEquals(List.of(other),service.thread(1,c,b).unreadIds());
            var blue=service.confirm(1,c,new MessageReadService.Views("b",List.of(other),"1",b));
            assertFalse(blue.hasReply());
            assertTrue(blue.hasUnread());
            var clear=service.confirm(1,c,new MessageReadService.Views("main",List.of(""+main),"2",null));
            assertFalse(clear.hasUnread());
            assertEquals(last,clear.lastReadMessageId());
        });
    }
}
