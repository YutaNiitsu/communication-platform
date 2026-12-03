package com.example.app.dto.messageRead;

import com.fasterxml.jackson.annotation.JsonProperty;

public record UnreadSummaryDTO(

        @JsonProperty("total_unread_count")
        Long totalUnreadCount

) {}