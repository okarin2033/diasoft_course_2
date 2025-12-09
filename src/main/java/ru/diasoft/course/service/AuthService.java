package ru.diasoft.course.service;

import ru.diasoft.course.dto.AuthResponse;
import ru.diasoft.course.dto.LoginRequest;

public interface AuthService {
    AuthResponse login(LoginRequest loginRequest);

    AuthResponse register(LoginRequest registerRequest);

    AuthResponse getCurrentUser();
}
