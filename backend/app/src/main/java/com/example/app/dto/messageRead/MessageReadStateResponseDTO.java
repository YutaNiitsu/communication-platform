package com.example.app.dto.messageRead;

import com.fasterxml.jackson.annotation.JsonProperty;

public record MessageReadStateResponseDTO(

        @JsonProperty("channel_id")
        Long channelId,

        @JsonProperty("last_read_message_id")
        Long lastReadMessageId

) {}