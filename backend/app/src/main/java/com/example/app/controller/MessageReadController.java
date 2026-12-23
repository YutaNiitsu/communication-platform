package com.example.app.controller;

import com.example.app.service.MessageReadService;
import com.example.app.service.MessageReadService.State;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/channels")
@RequiredArgsConstructor
public class MessageReadController {
    private final MessageReadService service;

    @GetMapping("/read-states")
    public List<State> states(@RequestParam(required=false) Long channelId, HttpServletRequest request) {
        return service.states(service.user(request),channelId);
    }

    @GetMapping("/{channelId}/threads/{parent}/read-state")
    public MessageReadService.ThreadState thread(@PathVariable Long channelId,
            @PathVariable Long parent,HttpServletRequest request) {
        return service.thread(service.user(request),channelId,parent);
    }

    @GetMapping("/{channelId}/messages/{id}/notification-context")
    public org.springframework.http.ResponseEntity<MessageReadService.Notice> notice(
            @PathVariable Long channelId, @PathVariable Long id, HttpServletRequest request) {
        return org.springframework.http.ResponseEntity.ok()
            .cacheControl(org.springframework.http.CacheControl.noStore())
            .body(service.notice(service.user(request),channelId,id));
    }

    @PostMapping({"/{channelId}/read","/{channelId}/views"})
    public State confirm(@PathVariable Long channelId, @RequestBody MessageReadService.Views body,
                         HttpServletRequest request) {
        return service.confirm(service.user(request),channelId,body);
    }
}
