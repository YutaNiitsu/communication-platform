package com.example.app.controller;

import com.example.app.dto.messageRead.ChannelUnreadCountDTO;
import com.example.app.dto.messageRead.MessageReadRequestDTO;
import com.example.app.dto.messageRead.MessageReadStateResponseDTO;
import com.example.app.service.MessageReadService;

import jakarta.servlet.http.HttpServletRequest;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/channels")
@RequiredArgsConstructor
public class MessageReadController {

    private final MessageReadService
            messageReadService;

    /**
     * 既読更新
     */
    @PostMapping("/{channelId}/read")
    public void updateReadState(

            @PathVariable
            Long channelId,

            @RequestBody
            MessageReadRequestDTO request,

            HttpServletRequest httpRequest
    ) {

        messageReadService.updateReadState(
                channelId,
                request,
                httpRequest
        );
    }

    /**
     * チャンネル別未読件数取得
     */
    @GetMapping("/unread-counts")
    public List<ChannelUnreadCountDTO>
    getUnreadCounts(
            HttpServletRequest httpRequest
    ) {

        return messageReadService
                .getUnreadCounts(
                        httpRequest
                );
    }

    /**
     * 未読線表示用の最終既読位置取得
     */
    // @GetMapping("/{channelId}/read-state")
    // public MessageReadStateResponseDTO
    // getReadState(

    //         @PathVariable
    //         Long channelId,

    //         HttpServletRequest httpRequest
    // ) {

    //     return messageReadService
    //             .getReadState(
    //                     channelId,
    //                     httpRequest
    //             );
    // }
}