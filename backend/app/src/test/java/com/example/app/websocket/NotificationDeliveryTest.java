package com.example.app.websocket;

import com.example.app.websocket.session.UserSessionRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.WebSocketSession;
import java.util.List;
import java.util.Map;
import static org.mockito.Mockito.*;

class NotificationDeliveryTest {
    @Test void combinesSubscribersAndRecipientsOncePerConnection() throws Exception {
        var registry=new UserSessionRegistry();
        var publisher=new WebSocketEventPublisher(registry);
        var a=mock(WebSocketSession.class);
        var b=mock(WebSocketSession.class);
        var other=mock(WebSocketSession.class);
        for(var session: List.of(a,b,other))when(session.isOpen()).thenReturn(true);
        registry.register(1L,a);
        registry.register(2L,b);
        registry.register(3L,other);
        registry.subscribe(1L,7L);
        registry.subscribe(2L,8L);
        publisher.sendMessageCreated(7L,Map.of("id",42L),List.of(1L,2L));
        verify(a,times(1)).sendMessage(any());
        verify(b,times(1)).sendMessage(any());
        verify(other,never()).sendMessage(any());
    }
}
