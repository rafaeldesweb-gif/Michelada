ALTER TABLE users
  ADD INDEX idx_users_role_created (role, created_at, id),
  ADD INDEX idx_users_name_id (name, id);

ALTER TABLE auth_sessions
  ADD INDEX idx_sessions_expiry_revoked (expires_at, revoked_at),
  ADD INDEX idx_sessions_user_seen (user_id, last_seen_at);

ALTER TABLE messages
  ADD INDEX idx_messages_recipient_time (recipient_id, created_at, id),
  ADD INDEX idx_messages_sender_time (sender_id, created_at, id);

ALTER TABLE conversation_messages
  ADD INDEX idx_conversation_messages_sender_time (sender_id, created_at, id);

ALTER TABLE network_sessions
  ADD INDEX idx_network_sessions_status_connected (status, connected_at),
  ADD INDEX idx_network_sessions_disconnected (disconnected_at);

ALTER TABLE network_traffic
  ADD INDEX idx_network_traffic_measured_session (measured_at, session_id);

ALTER TABLE admin_operations
  ADD INDEX idx_admin_operations_admin_created (admin_user_id, created_at);

ALTER TABLE audit_events
  ADD INDEX idx_audit_events_action_date (action, created_at),
  ADD INDEX idx_audit_events_actor_date (actor_user_id, created_at),
  ADD INDEX idx_audit_events_target_date (target_type, target_id, created_at);
