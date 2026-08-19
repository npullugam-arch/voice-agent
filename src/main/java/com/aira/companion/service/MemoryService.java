package com.aira.companion.service;

import com.aira.companion.model.Memory;
import com.aira.companion.model.User;
import com.aira.companion.repository.MemoryRepository;
import com.aira.companion.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class MemoryService {

    private final UserRepository userRepository;
    private final MemoryRepository memoryRepository;

    public MemoryService(UserRepository userRepository, MemoryRepository memoryRepository) {
        this.userRepository = userRepository;
        this.memoryRepository = memoryRepository;
    }

    public User createUser(String name) {
        User user = new User();
        user.setName(name);
        return userRepository.save(user);
    }

    public void saveMemory(Long userId, String category, String content) {
        if (userId == null || category == null || category.isBlank() || content == null || content.isBlank()) {
            return;
        }

        Memory memory = new Memory();
        memory.setUserId(userId);
        memory.setCategory(category.trim());
        memory.setContent(content.trim());
        memoryRepository.save(memory);
    }

    public List<Memory> getMemories(Long userId) {
        return memoryRepository.findAll().stream()
                .filter(memory -> memory.getUserId().equals(userId))
                .toList();
    }
}
