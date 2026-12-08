
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "child_game_progress": {
                  Row: {
                    "best_score": number,"child_id": string,"completed_at": string | null,"completions_count": number,"game_type": string,"id": string,"item_key": string,"progress_percent": number,"state_json": NonNullable<Json>,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "best_score"?: number,"child_id": string,"completed_at"?: string | null,"completions_count"?: number,"game_type": string,"id"?: string,"item_key": string,"progress_percent"?: number,"state_json"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "best_score"?: number,"child_id"?: string,"completed_at"?: string | null,"completions_count"?: number,"game_type"?: string,"id"?: string,"item_key"?: string,"progress_percent"?: number,"state_json"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_game_progress_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "child_game_progress_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"child_game_settings": {
                  Row: {
                    "bonus_star_value": number,"child_id": string,"daily_bonus_cap": number,"daily_limit_minutes": number | null,"math_level": number,"preferred_language": string,"reading_level": number,"updated_at": string,"weekend_limit_minutes": number | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bonus_star_value"?: number,"child_id": string,"daily_bonus_cap"?: number,"daily_limit_minutes"?: number | null,"math_level"?: number,"preferred_language"?: string,"reading_level"?: number,"updated_at"?: string,"weekend_limit_minutes"?: number | null,"workspace_id": string
                  }
                  Update: {
                    "bonus_star_value"?: number,"child_id"?: string,"daily_bonus_cap"?: number,"daily_limit_minutes"?: number | null,"math_level"?: number,"preferred_language"?: string,"reading_level"?: number,"updated_at"?: string,"weekend_limit_minutes"?: number | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_game_settings_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "child_game_settings_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"child_game_usage_daily": {
                  Row: {
                    "bonus_minutes": number,"child_id": string,"last_heartbeat_at": string | null,"seconds_used": number,"updated_at": string,"usage_date": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bonus_minutes"?: number,"child_id": string,"last_heartbeat_at"?: string | null,"seconds_used"?: number,"updated_at"?: string,"usage_date": string,"workspace_id": string
                  }
                  Update: {
                    "bonus_minutes"?: number,"child_id"?: string,"last_heartbeat_at"?: string | null,"seconds_used"?: number,"updated_at"?: string,"usage_date"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_game_usage_daily_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "child_game_usage_daily_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"child_profiles": {
                  Row: {
                    "archived_at": string | null,"avatar": string,"color": string,"created_at": string,"display_name": string,"id": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"avatar"?: string,"color"?: string,"created_at"?: string,"display_name": string,"id"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"avatar"?: string,"color"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_profiles_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"game_bonus_requests": {
                  Row: {
                    "child_id": string,"feedback": string | null,"game_type": string,"id": string,"progress_id": string,"requested_at": string,"requested_by": string,"requested_on": string,"reviewed_at": string | null,"reviewed_by": string | null,"round_no": number,"star_value": number,"stars_awarded": number | null,"status": Database["public"]['Enums']["review_status"],"summary": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"feedback"?: string | null,"game_type": string,"id"?: string,"progress_id": string,"requested_at"?: string,"requested_by": string,"requested_on": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"round_no": number,"star_value": number,"stars_awarded"?: number | null,"status"?: Database["public"]['Enums']["review_status"],"summary": string,"workspace_id": string
                  }
                  Update: {
                    "child_id"?: string,"feedback"?: string | null,"game_type"?: string,"id"?: string,"progress_id"?: string,"requested_at"?: string,"requested_by"?: string,"requested_on"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"round_no"?: number,"star_value"?: number,"stars_awarded"?: number | null,"status"?: Database["public"]['Enums']["review_status"],"summary"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_bonus_requests_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "game_bonus_requests_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "game_bonus_requests_progress_id_workspace_id_fkey"
      columns: ["progress_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_game_progress"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"mission_assignments": {
                  Row: {
                    "child_id": string,"created_at": string,"due_on": string,"id": string,"mission_id": string,"star_value": number,"status": Database["public"]['Enums']["assignment_status"],"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"due_on": string,"id"?: string,"mission_id": string,"star_value": number,"status"?: Database["public"]['Enums']["assignment_status"],"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"due_on"?: string,"id"?: string,"mission_id"?: string,"star_value"?: number,"status"?: Database["public"]['Enums']["assignment_status"],"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mission_assignments_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "mission_assignments_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "mission_assignments_mission_id_workspace_id_fkey"
      columns: ["mission_id","workspace_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"mission_children": {
                  Row: {
                    "child_id": string,"created_at": string,"mission_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"mission_id": string,"workspace_id": string
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"mission_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mission_children_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "mission_children_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "mission_children_mission_id_workspace_id_fkey"
      columns: ["mission_id","workspace_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"mission_submissions": {
                  Row: {
                    "assignment_id": string,"child_id": string,"feedback": string | null,"id": string,"reviewed_at": string | null,"reviewed_by": string | null,"stars_awarded": number | null,"status": Database["public"]['Enums']["review_status"],"submitted_at": string,"submitted_by": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"child_id": string,"feedback"?: string | null,"id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"stars_awarded"?: number | null,"status"?: Database["public"]['Enums']["review_status"],"submitted_at"?: string,"submitted_by": string,"workspace_id": string
                  }
                  Update: {
                    "assignment_id"?: string,"child_id"?: string,"feedback"?: string | null,"id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"stars_awarded"?: number | null,"status"?: Database["public"]['Enums']["review_status"],"submitted_at"?: string,"submitted_by"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mission_submissions_assignment_id_workspace_id_fkey"
      columns: ["assignment_id","workspace_id"]
isOneToOne: false
      referencedRelation: "mission_assignments"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "mission_submissions_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "mission_submissions_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"missions": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string,"description": string,"end_on": string | null,"id": string,"is_active": boolean,"recurrence": Database["public"]['Enums']["mission_recurrence"],"star_value": number,"start_on": string,"title": string,"updated_at": string,"weekdays": (number)[],"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by": string,"description"?: string,"end_on"?: string | null,"id"?: string,"is_active"?: boolean,"recurrence"?: Database["public"]['Enums']["mission_recurrence"],"star_value": number,"start_on": string,"title": string,"updated_at"?: string,"weekdays"?: (number)[],"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string,"end_on"?: string | null,"id"?: string,"is_active"?: boolean,"recurrence"?: Database["public"]['Enums']["mission_recurrence"],"star_value"?: number,"start_on"?: string,"title"?: string,"updated_at"?: string,"weekdays"?: (number)[],"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "missions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reward_redemptions": {
                  Row: {
                    "child_id": string,"id": string,"note": string | null,"requested_at": string,"requested_by": string,"reviewed_at": string | null,"reviewed_by": string | null,"reward_id": string,"star_cost": number,"status": Database["public"]['Enums']["redemption_status"],"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"id"?: string,"note"?: string | null,"requested_at"?: string,"requested_by": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"reward_id": string,"star_cost": number,"status"?: Database["public"]['Enums']["redemption_status"],"workspace_id": string
                  }
                  Update: {
                    "child_id"?: string,"id"?: string,"note"?: string | null,"requested_at"?: string,"requested_by"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"reward_id"?: string,"star_cost"?: number,"status"?: Database["public"]['Enums']["redemption_status"],"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reward_redemptions_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "reward_redemptions_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "reward_redemptions_reward_id_workspace_id_fkey"
      columns: ["reward_id","workspace_id"]
isOneToOne: false
      referencedRelation: "rewards"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"rewards": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"description": string,"id": string,"is_active": boolean,"requires_approval": boolean,"star_cost": number,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"is_active"?: boolean,"requires_approval"?: boolean,"star_cost": number,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"is_active"?: boolean,"requires_approval"?: boolean,"star_cost"?: number,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rewards_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"star_ledger": {
                  Row: {
                    "amount": number,"child_id": string,"created_at": string,"created_by": string,"entry_type": Database["public"]['Enums']["ledger_entry_type"],"game_bonus_request_id": string | null,"id": string,"reason": string,"redemption_id": string | null,"reverses_entry_id": string | null,"submission_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"child_id": string,"created_at"?: string,"created_by": string,"entry_type": Database["public"]['Enums']["ledger_entry_type"],"game_bonus_request_id"?: string | null,"id"?: string,"reason"?: string,"redemption_id"?: string | null,"reverses_entry_id"?: string | null,"submission_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number,"child_id"?: string,"created_at"?: string,"created_by"?: string,"entry_type"?: Database["public"]['Enums']["ledger_entry_type"],"game_bonus_request_id"?: string | null,"id"?: string,"reason"?: string,"redemption_id"?: string | null,"reverses_entry_id"?: string | null,"submission_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "star_ledger_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_balances"
      referencedColumns: ["child_id","workspace_id"]
    },{
      foreignKeyName: "star_ledger_child_id_workspace_id_fkey"
      columns: ["child_id","workspace_id"]
isOneToOne: false
      referencedRelation: "child_profiles"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "star_ledger_game_bonus_request_id_fkey"
      columns: ["game_bonus_request_id"]
isOneToOne: true
      referencedRelation: "game_bonus_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "star_ledger_redemption_id_fkey"
      columns: ["redemption_id"]
isOneToOne: true
      referencedRelation: "reward_redemptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "star_ledger_reverses_entry_id_fkey"
      columns: ["reverses_entry_id"]
isOneToOne: true
      referencedRelation: "star_ledger"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "star_ledger_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: true
      referencedRelation: "mission_submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_members": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_private": {
                  Row: {
                    "failed_pin_attempts": number,"parent_pin_hash": string | null,"pin_locked_until": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "failed_pin_attempts"?: number,"parent_pin_hash"?: string | null,"pin_locked_until"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "failed_pin_attempts"?: number,"parent_pin_hash"?: string | null,"pin_locked_until"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_private_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"name": string,"timezone": string,"updated_at": string,"workspace_type": Database["public"]['Enums']["workspace_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"name": string,"timezone"?: string,"updated_at"?: string,"workspace_type"?: Database["public"]['Enums']["workspace_type"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"name"?: string,"timezone"?: string,"updated_at"?: string,"workspace_type"?: Database["public"]['Enums']["workspace_type"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "child_balances": {
                  Row: {
                    "balance": number | null,"child_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "child_profiles_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "adjust_stars":
{ Args: { "p_amount": number,"p_child": string,"p_reason": string }; Returns: undefined
                           },
"approve_redemption_internal":
{ Args: { "p_redemption": string }; Returns: undefined
                           },
"archive_mission":
{ Args: { "p_mission": string }; Returns: undefined
                           },
"cancel_redemption":
{ Args: { "p_redemption": string }; Returns: undefined
                           },
"child_balance_internal":
{ Args: { "p_child": string }; Returns: number
                           },
"child_effective_limit_minutes_internal":
{ Args: { "p_child": string,"p_day": string }; Returns: number
                           },
"complete_game_round":
{ Args: { "p_child": string,"p_game_type": string,"p_item_key": string,"p_score": number,"p_state": Json,"p_summary": string }; Returns: Json
                           },
"create_family":
{ Args: { "p_display_name"?: string,"p_name": string,"p_parent_pin": string,"p_timezone": string }; Returns: string
                           },
"dashboard_metrics":
{ Args: { "p_child"?: string,"p_from": string,"p_to": string,"p_workspace": string }; Returns: Json
                           },
"ensure_assignments":
{ Args: { "p_from": string,"p_to": string,"p_workspace": string }; Returns: undefined
                           },
"format_game_time_status_internal":
{ Args: { "p_bonus_minutes": number,"p_day": string,"p_limit_minutes": number,"p_seconds_used": number }; Returns: Json
                           },
"game_heartbeat":
{ Args: { "p_child": string }; Returns: Json
                           },
"game_time_status":
{ Args: { "p_child": string }; Returns: Json
                           },
"grant_game_time":
{ Args: { "p_child": string,"p_minutes": number,"p_parent_pin": string }; Returns: Json
                           },
"is_workspace_member":
{ Args: { "p_workspace": string }; Returns: boolean
                           },
"is_workspace_owner":
{ Args: { "p_workspace": string }; Returns: boolean
                           },
"mission_occurs_on":
{ Args: { "p_day": string,"p_mission": Omit<Database["public"]['Tables']["missions"]['Row'], Database["public"]['Tables']["missions"]['ComputedFields']> }; Returns: boolean
                           },
"request_redemption":
{ Args: { "p_child": string,"p_reward": string }; Returns: Json
                           },
"reset_game_time_today":
{ Args: { "p_child": string }; Returns: undefined
                           },
"review_game_bonus":
{ Args: { "p_approve": boolean,"p_feedback"?: string,"p_request": string,"p_stars"?: number }; Returns: Json
                           },
"review_redemption":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_redemption": string }; Returns: Json
                           },
"review_submission":
{ Args: { "p_approve": boolean,"p_feedback"?: string,"p_stars"?: number,"p_submission": string }; Returns: Json
                           },
"save_child_game_settings":
{ Args: { "p_bonus_star_value": number,"p_child": string,"p_daily_bonus_cap": number,"p_daily_limit_minutes"?: number,"p_math_level": number,"p_preferred_language": string,"p_reading_level": number,"p_weekend_limit_minutes"?: number }; Returns: undefined
                           },
"save_game_progress":
{ Args: { "p_child": string,"p_game_type": string,"p_item_key": string,"p_percent": number,"p_state": Json }; Returns: string
                           },
"save_mission":
{ Args: { "p_child_ids": (string)[],"p_description": string,"p_end_on"?: string,"p_is_active": boolean,"p_mission"?: string,"p_recurrence": Database["public"]['Enums']["mission_recurrence"],"p_star_value": number,"p_start_on": string,"p_title": string,"p_weekdays": (number)[],"p_workspace": string }; Returns: string
                           },
"set_parent_pin":
{ Args: { "p_parent_pin": string,"p_workspace": string }; Returns: undefined
                           },
"shares_workspace_with":
{ Args: { "p_user": string }; Returns: boolean
                           },
"submit_assignment":
{ Args: { "p_assignment": string }; Returns: string
                           },
"verify_parent_pin":
{ Args: { "p_parent_pin": string,"p_workspace": string }; Returns: Json
                           },
"workspace_today":
{ Args: { "p_workspace": string }; Returns: string
                           }
          }
          Enums: {
            "assignment_status": "open"|"submitted"|"approved"|"cancelled","ledger_entry_type": "earn"|"spend"|"adjustment"|"reversal"|"game_bonus","member_role": "owner"|"guardian","mission_recurrence": "once"|"daily"|"weekly","redemption_status": "pending"|"approved"|"declined"|"cancelled","review_status": "pending"|"approved"|"declined","workspace_type": "family"|"school"|"daycare"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "assignment_status": ["open", "submitted", "approved", "cancelled"],"ledger_entry_type": ["earn", "spend", "adjustment", "reversal", "game_bonus"],"member_role": ["owner", "guardian"],"mission_recurrence": ["once", "daily", "weekly"],"redemption_status": ["pending", "approved", "declined", "cancelled"],"review_status": ["pending", "approved", "declined"],"workspace_type": ["family", "school", "daycare"]
          }
        }
} as const
