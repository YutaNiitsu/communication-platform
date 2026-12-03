package com.example.app.dto.messageRead;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

public record MessageReadResponseDTO(

        @JsonProperty("user_id")
        Long userId,

        @JsonProperty("channel_id")
        Long channelId,

        @JsonProperty("last_read_message_id")
        Long lastReadMessageId,

        @JsonProperty("created_at")
        LocalDateTime createdAt,

        @JsonProperty("updated_at")
        LocalDateTime updatedAt

) {}