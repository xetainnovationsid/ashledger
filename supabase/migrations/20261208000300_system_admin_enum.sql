-- Add the system_admin enum value in its own migration so subsequent migrations can reference it safely.
alter type app_role add value if not exists 'system_admin';
