-- Add 'game_bonus' to ledger_entry_type in its own migration so subsequent
-- migrations can reference the new enum value inside a transaction.
alter type public.ledger_entry_type add value if not exists 'game_bonus';
