package ru.diasoft.course.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.diasoft.course.domain.User;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
}
