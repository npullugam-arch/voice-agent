package com.aira.companion.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class MemoryController {

    @GetMapping("/memory/status")
    public ResponseEntity<Map<String, Object>> memoryStatus() {
        return ResponseEntity.ok(Map.of(
                "enabled", false,
                "message", "Persistence is ready for future Supabase integration."
        ));
    }
}
