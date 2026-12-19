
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
            "audit_issues": {
                  Row: {
                    "audit_id": string,"details": NonNullable<Json>,"id": number,"page_url": string,"rule": string,"severity": Database["public"]['Enums']["severity"],"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audit_id": string,"details"?: NonNullable<Json>,"id"?: never,"page_url": string,"rule": string,"severity": Database["public"]['Enums']["severity"],"website_id": string
                  }
                  Update: {
                    "audit_id"?: string,"details"?: NonNullable<Json>,"id"?: never,"page_url"?: string,"rule"?: string,"severity"?: Database["public"]['Enums']["severity"],"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_issues_audit_id_fkey"
      columns: ["audit_id"]
isOneToOne: false
      referencedRelation: "seo_audits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_issues_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"google_connections": {
                  Row: {
                    "created_at": string,"google_email": string,"id": string,"scopes": (string)[],"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"google_email": string,"id"?: string,"scopes": (string)[],"status"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"google_email"?: string,"id"?: string,"scopes"?: (string)[],"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"google_tokens": {
                  Row: {
                    "connection_id": string,"refresh_token_enc": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "connection_id": string,"refresh_token_enc": string,"updated_at"?: string
                  }
                  Update: {
                    "connection_id"?: string,"refresh_token_enc"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "google_tokens_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: true
      referencedRelation: "google_connections"
      referencedColumns: ["id"]
    }
                  ]
                },"keyword_performance": {
                  Row: {
                    "clicks": number,"date": string,"impressions": number,"keyword_id": number,"position": number,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clicks": number,"date": string,"impressions": number,"keyword_id": number,"position": number,"website_id": string
                  }
                  Update: {
                    "clicks"?: number,"date"?: string,"impressions"?: number,"keyword_id"?: number,"position"?: number,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "keyword_performance_keyword_id_fkey"
      columns: ["keyword_id"]
isOneToOne: false
      referencedRelation: "keywords"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "keyword_performance_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"keywords": {
                  Row: {
                    "created_at": string,"id": number,"is_branded": boolean,"is_tracked": boolean,"query": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"is_branded"?: boolean,"is_tracked"?: boolean,"query": string,"website_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"is_branded"?: boolean,"is_tracked"?: boolean,"query"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "keywords_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"page_performance": {
                  Row: {
                    "clicks": number,"date": string,"impressions": number,"page_id": number,"position": number,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clicks": number,"date": string,"impressions": number,"page_id": number,"position": number,"website_id": string
                  }
                  Update: {
                    "clicks"?: number,"date"?: string,"impressions"?: number,"page_id"?: number,"position"?: number,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "page_performance_page_id_fkey"
      columns: ["page_id"]
isOneToOne: false
      referencedRelation: "website_pages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "page_performance_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email_reports": boolean,"full_name": string | null,"id": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email_reports"?: boolean,"full_name"?: string | null,"id": string,"timezone"?: string
                  }
                  Update: {
                    "created_at"?: string,"email_reports"?: boolean,"full_name"?: string | null,"id"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recommendations": {
                  Row: {
                    "ai_explanation": string | null,"created_at": string,"detail": NonNullable<Json>,"fingerprint": string,"id": string,"impact_clicks": number,"kind": string,"status": Database["public"]['Enums']["reco_status"],"title": string,"updated_at": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_explanation"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"fingerprint": string,"id"?: string,"impact_clicks"?: number,"kind": string,"status"?: Database["public"]['Enums']["reco_status"],"title": string,"updated_at"?: string,"website_id": string
                  }
                  Update: {
                    "ai_explanation"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"fingerprint"?: string,"id"?: string,"impact_clicks"?: number,"kind"?: string,"status"?: Database["public"]['Enums']["reco_status"],"title"?: string,"updated_at"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recommendations_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"emailed_at": string | null,"id": string,"period_end": string,"period_start": string,"storage_path": string | null,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"emailed_at"?: string | null,"id"?: string,"period_end": string,"period_start": string,"storage_path"?: string | null,"website_id": string
                  }
                  Update: {
                    "created_at"?: string,"emailed_at"?: string | null,"id"?: string,"period_end"?: string,"period_start"?: string,"storage_path"?: string | null,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"search_performance": {
                  Row: {
                    "clicks": number,"date": string,"impressions": number,"position": number,"provisional": boolean,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clicks": number,"date": string,"impressions": number,"position": number,"provisional"?: boolean,"website_id": string
                  }
                  Update: {
                    "clicks"?: number,"date"?: string,"impressions"?: number,"position"?: number,"provisional"?: boolean,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "search_performance_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"seo_audits": {
                  Row: {
                    "created_at": string,"finished_at": string | null,"id": string,"pages_crawled": number,"score": number | null,"started_at": string | null,"status": Database["public"]['Enums']["job_status"],"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"finished_at"?: string | null,"id"?: string,"pages_crawled"?: number,"score"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"],"website_id": string
                  }
                  Update: {
                    "created_at"?: string,"finished_at"?: string | null,"id"?: string,"pages_crawled"?: number,"score"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"],"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seo_audits_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "current_period_end": string | null,"plan": Database["public"]['Enums']["plan_tier"],"provider": string | null,"provider_customer_id": string | null,"provider_subscription_id": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_period_end"?: string | null,"plan"?: Database["public"]['Enums']["plan_tier"],"provider"?: string | null,"provider_customer_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "current_period_end"?: string | null,"plan"?: Database["public"]['Enums']["plan_tier"],"provider"?: string | null,"provider_customer_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sync_jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"dedupe_key": string,"id": number,"kind": Database["public"]['Enums']["job_kind"],"last_error": string | null,"locked_at": string | null,"payload": NonNullable<Json>,"run_after": string,"status": Database["public"]['Enums']["job_status"],"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string,"id"?: never,"kind": Database["public"]['Enums']["job_kind"],"last_error"?: string | null,"locked_at"?: string | null,"payload"?: NonNullable<Json>,"run_after"?: string,"status"?: Database["public"]['Enums']["job_status"],"website_id": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["job_kind"],"last_error"?: string | null,"locked_at"?: string | null,"payload"?: NonNullable<Json>,"run_after"?: string,"status"?: Database["public"]['Enums']["job_status"],"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sync_jobs_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"website_pages": {
                  Row: {
                    "http_status": number | null,"id": number,"index_status": string | null,"last_crawled_at": string | null,"last_inspected_at": string | null,"meta_description": string | null,"title": string | null,"url": string,"website_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "http_status"?: number | null,"id"?: never,"index_status"?: string | null,"last_crawled_at"?: string | null,"last_inspected_at"?: string | null,"meta_description"?: string | null,"title"?: string | null,"url": string,"website_id": string
                  }
                  Update: {
                    "http_status"?: number | null,"id"?: never,"index_status"?: string | null,"last_crawled_at"?: string | null,"last_inspected_at"?: string | null,"meta_description"?: string | null,"title"?: string | null,"url"?: string,"website_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "website_pages_website_id_fkey"
      columns: ["website_id"]
isOneToOne: false
      referencedRelation: "websites"
      referencedColumns: ["id"]
    }
                  ]
                },"websites": {
                  Row: {
                    "backfill_done": boolean,"brand_terms": (string)[],"connection_id": string | null,"created_at": string,"domain": string,"final_data_date": string | null,"gsc_site_url": string,"id": string,"last_synced_at": string | null,"latest_data_date": string | null,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "backfill_done"?: boolean,"brand_terms"?: (string)[],"connection_id"?: string | null,"created_at"?: string,"domain": string,"final_data_date"?: string | null,"gsc_site_url": string,"id"?: string,"last_synced_at"?: string | null,"latest_data_date"?: string | null,"name": string,"user_id": string
                  }
                  Update: {
                    "backfill_done"?: boolean,"brand_terms"?: (string)[],"connection_id"?: string | null,"created_at"?: string,"domain"?: string,"final_data_date"?: string | null,"gsc_site_url"?: string,"id"?: string,"last_synced_at"?: string | null,"latest_data_date"?: string | null,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "websites_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "google_connections"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "claim_jobs":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"created_at": string,
"dedupe_key": string,
"id": number,
"kind": Database["public"]['Enums']["job_kind"],
"last_error": string | null,
"locked_at": string | null,
"payload": NonNullable<Json>,
"run_after": string,
"status": Database["public"]['Enums']["job_status"],
"website_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "sync_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"contains_pattern":
{ Args: { "p_text": string }; Returns: string
                           },
"get_data_start":
{ Args: { "p_website": string }; Returns: string
                           },
"get_keywords":
{ Args: { "p_branded"?: boolean,"p_desc"?: boolean,"p_end": string,"p_limit"?: number,"p_offset"?: number,"p_position"?: string,"p_prev_end": string,"p_prev_start": string,"p_search"?: string,"p_sort"?: string,"p_spark_start"?: string,"p_start": string,"p_tracked_only"?: boolean,"p_website": string }; Returns: {
              "avg_position": number,"clicks": number,"clicks_change": number,"ctr": number,"impressions": number,"is_branded": boolean,"is_tracked": boolean,"keyword_id": number,"position_change": number,"query": string,"spark": (number)[],"total_count": number
            }[]
                           },
"get_movers":
{ Args: { "p_end": string,"p_limit"?: number,"p_prev_end": string,"p_prev_start": string,"p_start": string,"p_website": string }; Returns: {
              "clicks": number,"clicks_change": number,"is_branded": boolean,"is_tracked": boolean,"keyword_id": number,"prev_clicks": number,"query": string
            }[]
                           },
"get_overview":
{ Args: { "p_end": string,"p_start": string,"p_website": string }; Returns: {
              "avg_position": number,"clicks": number,"ctr": number,"impressions": number,"prev_avg_position": number,"prev_clicks": number,"prev_ctr": number,"prev_impressions": number
            }[]
                           },
"get_pages":
{ Args: { "p_desc"?: boolean,"p_end": string,"p_limit"?: number,"p_offset"?: number,"p_position"?: string,"p_prev_end": string,"p_prev_start": string,"p_search"?: string,"p_sort"?: string,"p_spark_start"?: string,"p_start": string,"p_website": string }; Returns: {
              "avg_position": number,"clicks": number,"clicks_change": number,"ctr": number,"impressions": number,"page_id": number,"position_change": number,"spark": (number)[],"total_count": number,"url": string
            }[]
                           },
"owns_website":
{ Args: { "p_website": string }; Returns: boolean
                           },
"position_bucket_matches":
{ Args: { "p_bucket": string,"p_position": number }; Returns: boolean
                           },
"purge_history":
{ Args: { "p_before": string,"p_website": string }; Returns: undefined
                           },
"refresh_website_dates":
{ Args: { "p_website": string }; Returns: undefined
                           },
"set_keyword_tracked":
{ Args: { "p_keyword": number,"p_limit": number,"p_tracked": boolean,"p_website": string }; Returns: string
                           },
"sync_page_performance":
{ Args: { "p_end": string,"p_rows": Json,"p_start": string,"p_website": string }; Returns: number
                           },
"sync_query_performance":
{ Args: { "p_end": string,"p_rows": Json,"p_start": string,"p_website": string }; Returns: number
                           },
"sync_site_totals":
{ Args: { "p_end": string,"p_rows": Json,"p_start": string,"p_website": string }; Returns: number
                           },
"user_plan":
{ Args: { "p_user": string }; Returns: Database["public"]['Enums']["plan_tier"]
                           }
          }
          Enums: {
            "job_kind": "backfill"|"daily_sync"|"audit"|"pagespeed"|"inspect_urls"|"recommendations"|"weekly_report","job_status": "queued"|"running"|"done"|"failed","plan_tier": "free"|"starter"|"pro"|"agency","reco_status": "open"|"done"|"dismissed","severity": "critical"|"warning"|"notice"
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
            "job_kind": ["backfill", "daily_sync", "audit", "pagespeed", "inspect_urls", "recommendations", "weekly_report"],"job_status": ["queued", "running", "done", "failed"],"plan_tier": ["free", "starter", "pro", "agency"],"reco_status": ["open", "done", "dismissed"],"severity": ["critical", "warning", "notice"]
          }
        }
} as const
