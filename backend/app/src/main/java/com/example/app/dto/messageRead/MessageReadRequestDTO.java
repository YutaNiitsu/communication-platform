package com.example.app.dto.messageRead;

import com.fasterxml.jackson.annotation.JsonProperty;

public record MessageReadRequestDTO(

        @JsonProperty("last_read_message_id")
        Long lastReadMessageId

) {}