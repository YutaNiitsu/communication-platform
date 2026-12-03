package com.example.app.domain.messageRead;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class MessageReadEntity {

    private Long userId;

    private Long channelId;

    private Long lastReadMessageId;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}