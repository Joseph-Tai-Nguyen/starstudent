/** Shape returned by every form Server Action (used with useActionState). */
export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

const DB_ERROR_MESSAGES: Record<string, string> = {
  not_found: "That item couldn't be found. It may have been removed.",
  not_authenticated: "Please sign in again.",
  already_has_workspace: "You already have a family set up.",
  invalid_pin: "PIN must be 4 to 6 digits.",
  invalid_timezone: "Choose a valid timezone.",
  invalid_child: "One of the selected children isn't available.",
  no_children_selected: "Choose at least one child.",
  assignment_not_open: "This mission was already sent for review.",
  not_due_yet: "This mission isn't due yet.",
  invalid_star_value: "That star amount isn't allowed.",
  insufficient_stars: "Not enough stars for that yet.",
  reward_unavailable: "That reward isn't available right now.",
  redemption_not_pending: "That request was already handled.",
  reason_required: "Add a short reason for the adjustment.",
  invalid_date_range: "Choose a date range of one year or less.",
  invalid_game_settings: "Check the Play & Learn settings and try again.",
  invalid_time_extension: "Choose between 5 and 120 extra minutes.",
  state_too_large: "That drawing is too big to save. Try clearing a few strokes.",
  game_round_not_in_progress: "That round was already finished.",
  bonus_not_found: "That bonus request couldn't be found.",
};

/**
 * Map a Supabase/PostgREST error to a safe, friendly message. Domain functions
 * raise short snake_case codes; anything else gets a generic message so internal
 * details never reach the browser.
 */
export function friendlyError(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return "Something went wrong. Please try again.";
  const code = error.message?.trim() ?? "";
  if (DB_ERROR_MESSAGES[code]) return DB_ERROR_MESSAGES[code];
  if (error.code === "42501") return "You don't have permission to do that.";
  console.error("[mission-stars] unexpected database error", { code: error.code });
  return "Something went wrong. Please try again.";
}
