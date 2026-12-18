export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      analytics_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_name: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_name: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_name?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      appointment_types: {
        Row: {
          color: string
          created_at: string
          description: string | null
          display_order: number
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          display_order?: number
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          display_order?: number
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_type_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          doctor_id: string
          end_at: string
          id: string
          internal_notes: string | null
          laudo_id: string | null
          notes: string | null
          organization_id: string
          patient_email_snapshot: string | null
          patient_id: string | null
          patient_name_snapshot: string
          patient_phone_snapshot: string | null
          source: Database["public"]["Enums"]["appointment_source"]
          start_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_type_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          doctor_id: string
          end_at: string
          id?: string
          internal_notes?: string | null
          laudo_id?: string | null
          notes?: string | null
          organization_id: string
          patient_email_snapshot?: string | null
          patient_id?: string | null
          patient_name_snapshot: string
          patient_phone_snapshot?: string | null
          source?: Database["public"]["Enums"]["appointment_source"]
          start_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Update: {
          appointment_type_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          doctor_id?: string
          end_at?: string
          id?: string
          internal_notes?: string | null
          laudo_id?: string | null
          notes?: string | null
          organization_id?: string
          patient_email_snapshot?: string | null
          patient_id?: string | null
          patient_name_snapshot?: string
          patient_phone_snapshot?: string | null
          source?: Database["public"]["Enums"]["appointment_source"]
          start_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_appointment_type_id_fkey"
            columns: ["appointment_type_id"]
            isOneToOne: false
            referencedRelation: "appointment_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_laudo_id_fkey"
            columns: ["laudo_id"]
            isOneToOne: false
            referencedRelation: "laudos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          diff: Json | null
          entity: string
          entity_id: string
          id: string
          ip: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          diff?: Json | null
          entity: string
          entity_id: string
          id?: string
          ip?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          diff?: Json | null
          entity?: string
          entity_id?: string
          id?: string
          ip?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      booking_links: {
        Row: {
          allowed_appointment_type_ids: string[] | null
          created_at: string
          created_by: string
          doctor_id: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          label: string
          organization_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          allowed_appointment_type_ids?: string[] | null
          created_at?: string
          created_by: string
          doctor_id?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label: string
          organization_id: string
          token: string
        }
        Update: {
          allowed_appointment_type_ids?: string[] | null
          created_at?: string
          created_by?: string
          doctor_id?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string
          organization_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_conversations: {
        Row: {
          created_at: string | null
          id: string
          title: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          title?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          title?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string | null
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string | null
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string | null
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_logs: {
        Row: {
          accepted_at: string
          consent_type: string
          id: string
          ip: string | null
          metadata: Json | null
          user_agent: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          consent_type: string
          id?: string
          ip?: string | null
          metadata?: Json | null
          user_agent?: string | null
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          consent_type?: string
          id?: string
          ip?: string | null
          metadata?: Json | null
          user_agent?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      convenio_consentimento_textos: {
        Row: {
          created_at: string
          parceiro_slug: string
          texto: string
          versao: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          parceiro_slug: string
          texto: string
          versao: string
        }
        Update: {
          created_at?: string
          parceiro_slug?: string
          texto?: string
          versao?: string
        }
        Relationships: []
      }
      conversion_events_sent: {
        Row: {
          created_at: string
          event_name: string
          id: string
          stripe_subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          stripe_subscription_id: string
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          stripe_subscription_id?: string
        }
        Relationships: []
      }
      doctor_availability: {
        Row: {
          created_at: string
          doctor_id: string
          end_time: string
          id: string
          is_active: boolean
          organization_id: string
          start_time: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          end_time: string
          id?: string
          is_active?: boolean
          organization_id: string
          start_time: string
          updated_at?: string
          weekday: number
        }
        Update: {
          created_at?: string
          doctor_id?: string
          end_time?: string
          id?: string
          is_active?: boolean
          organization_id?: string
          start_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "doctor_availability_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_unavailability: {
        Row: {
          created_at: string
          created_by: string
          doctor_id: string
          end_at: string
          id: string
          organization_id: string
          reason: string | null
          recurrence_end_date: string | null
          recurrence_pattern: string
          recurrence_weekdays: number[] | null
          start_at: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          doctor_id: string
          end_at: string
          id?: string
          organization_id: string
          reason?: string | null
          recurrence_end_date?: string | null
          recurrence_pattern?: string
          recurrence_weekdays?: number[] | null
          start_at: string
          title?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          doctor_id?: string
          end_at?: string
          id?: string
          organization_id?: string
          reason?: string | null
          recurrence_end_date?: string | null
          recurrence_pattern?: string
          recurrence_weekdays?: number[] | null
          start_at?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "doctor_unavailability_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_sent_log: {
        Row: {
          id: string
          metadata: Json | null
          recipient_email: string
          sent_at: string
          template_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          metadata?: Json | null
          recipient_email: string
          sent_at?: string
          template_name: string
          user_id: string
        }
        Update: {
          id?: string
          metadata?: Json | null
          recipient_email?: string
          sent_at?: string
          template_name?: string
          user_id?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      evolution_reports: {
        Row: {
          created_at: string
          evolution_summary: string | null
          findings: Json | null
          id: string
          patient_id: string
          pdf_url: string | null
          recommendations: string | null
          report_markdown: string | null
          theoretical_basis: string | null
          timeline_data: Json | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evolution_summary?: string | null
          findings?: Json | null
          id?: string
          patient_id: string
          pdf_url?: string | null
          recommendations?: string | null
          report_markdown?: string | null
          theoretical_basis?: string | null
          timeline_data?: Json | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          evolution_summary?: string | null
          findings?: Json | null
          id?: string
          patient_id?: string
          pdf_url?: string | null
          recommendations?: string | null
          report_markdown?: string | null
          theoretical_basis?: string | null
          timeline_data?: Json | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "evolution_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      farmaceuticas: {
        Row: {
          ativo: boolean
          created_at: string
          email_farmacovigilancia: string
          id: string
          nome: string
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          email_farmacovigilancia: string
          id?: string
          nome: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email_farmacovigilancia?: string
          id?: string
          nome?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      feature_access: {
        Row: {
          created_at: string
          enabled: boolean
          expires_at: string | null
          feature_key: string
          granted_at: string
          granted_by: string | null
          id: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          expires_at?: string | null
          feature_key: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          expires_at?: string | null
          feature_key?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      fundadores_config: {
        Row: {
          id: boolean
          vagas_totais: number
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          vagas_totais?: number
        }
        Update: {
          id?: boolean
          vagas_totais?: number
        }
        Relationships: []
      }
      laudos: {
        Row: {
          ai_model: string | null
          ai_usage: Json | null
          audio_processing_status: string | null
          cid10_codes: Json | null
          clinical_context: Json | null
          complementary_exams: Json | null
          conducts: Json | null
          created_at: string
          diagnosis_diff: string | null
          diagnosis_main: string | null
          editor_last_saved: string | null
          finalized_at: string | null
          franquia_consumida: boolean
          generation_mode: string | null
          hypotheses: Json | null
          id: string
          import_source: string | null
          is_demo: boolean
          last_update_type: string | null
          legal_disclaimer: string | null
          patient_data: Json | null
          patient_id: string | null
          patient_markdown: string | null
          pdf_generated_at: string | null
          pdf_hash: string | null
          pdf_url: string | null
          pdf_verify_token: string | null
          pdf_version: number | null
          red_flags: Json | null
          report_markdown: string | null
          scientific_basis: Json | null
          sections: Json | null
          source_audio_url: string | null
          specialty: string | null
          status: string | null
          summary: Json | null
          title: string
          transcript: Json | null
          transcript_segments: Json | null
          transcript_status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          ai_usage?: Json | null
          audio_processing_status?: string | null
          cid10_codes?: Json | null
          clinical_context?: Json | null
          complementary_exams?: Json | null
          conducts?: Json | null
          created_at?: string
          diagnosis_diff?: string | null
          diagnosis_main?: string | null
          editor_last_saved?: string | null
          finalized_at?: string | null
          franquia_consumida?: boolean
          generation_mode?: string | null
          hypotheses?: Json | null
          id?: string
          import_source?: string | null
          is_demo?: boolean
          last_update_type?: string | null
          legal_disclaimer?: string | null
          patient_data?: Json | null
          patient_id?: string | null
          patient_markdown?: string | null
          pdf_generated_at?: string | null
          pdf_hash?: string | null
          pdf_url?: string | null
          pdf_verify_token?: string | null
          pdf_version?: number | null
          red_flags?: Json | null
          report_markdown?: string | null
          scientific_basis?: Json | null
          sections?: Json | null
          source_audio_url?: string | null
          specialty?: string | null
          status?: string | null
          summary?: Json | null
          title: string
          transcript?: Json | null
          transcript_segments?: Json | null
          transcript_status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_model?: string | null
          ai_usage?: Json | null
          audio_processing_status?: string | null
          cid10_codes?: Json | null
          clinical_context?: Json | null
          complementary_exams?: Json | null
          conducts?: Json | null
          created_at?: string
          diagnosis_diff?: string | null
          diagnosis_main?: string | null
          editor_last_saved?: string | null
          finalized_at?: string | null
          franquia_consumida?: boolean
          generation_mode?: string | null
          hypotheses?: Json | null
          id?: string
          import_source?: string | null
          is_demo?: boolean
          last_update_type?: string | null
          legal_disclaimer?: string | null
          patient_data?: Json | null
          patient_id?: string | null
          patient_markdown?: string | null
          pdf_generated_at?: string | null
          pdf_hash?: string | null
          pdf_url?: string | null
          pdf_verify_token?: string | null
          pdf_version?: number | null
          red_flags?: Json | null
          report_markdown?: string | null
          scientific_basis?: Json | null
          sections?: Json | null
          source_audio_url?: string | null
          specialty?: string | null
          status?: string | null
          summary?: Json | null
          title?: string
          transcript?: Json | null
          transcript_segments?: Json | null
          transcript_status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "laudos_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laudos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medications: {
        Row: {
          anvisa_situacao: string | null
          anvisa_titular: string | null
          anvisa_verificado_em: string | null
          apresentacao: string | null
          ativo: boolean
          cid10_relacionados: string[] | null
          classe_terapeutica: string | null
          concentracao: string | null
          contraindicacoes: string | null
          created_at: string
          destaque_ordem: number
          ean: string | null
          forma_farmaceutica: string | null
          id: string
          indicacoes: string | null
          is_parceiro: boolean
          laboratorio: string | null
          nome_comercial: string
          parceiro_nome: string | null
          pinned: boolean
          posologia_referencia: string | null
          preco_pmc: number | null
          principio_ativo: string
          registro_anvisa: string | null
          tarja: string | null
          tipo_receita: string | null
          updated_at: string
          via_administracao: string | null
        }
        ComputedFields: never
        Insert: {
          anvisa_situacao?: string | null
          anvisa_titular?: string | null
          anvisa_verificado_em?: string | null
          apresentacao?: string | null
          ativo?: boolean
          cid10_relacionados?: string[] | null
          classe_terapeutica?: string | null
          concentracao?: string | null
          contraindicacoes?: string | null
          created_at?: string
          destaque_ordem?: number
          ean?: string | null
          forma_farmaceutica?: string | null
          id?: string
          indicacoes?: string | null
          is_parceiro?: boolean
          laboratorio?: string | null
          nome_comercial: string
          parceiro_nome?: string | null
          pinned?: boolean
          posologia_referencia?: string | null
          preco_pmc?: number | null
          principio_ativo: string
          registro_anvisa?: string | null
          tarja?: string | null
          tipo_receita?: string | null
          updated_at?: string
          via_administracao?: string | null
        }
        Update: {
          anvisa_situacao?: string | null
          anvisa_titular?: string | null
          anvisa_verificado_em?: string | null
          apresentacao?: string | null
          ativo?: boolean
          cid10_relacionados?: string[] | null
          classe_terapeutica?: string | null
          concentracao?: string | null
          contraindicacoes?: string | null
          created_at?: string
          destaque_ordem?: number
          ean?: string | null
          forma_farmaceutica?: string | null
          id?: string
          indicacoes?: string | null
          is_parceiro?: boolean
          laboratorio?: string | null
          nome_comercial?: string
          parceiro_nome?: string | null
          pinned?: boolean
          posologia_referencia?: string | null
          preco_pmc?: number | null
          principio_ativo?: string
          registro_anvisa?: string | null
          tarja?: string | null
          tipo_receita?: string | null
          updated_at?: string
          via_administracao?: string | null
        }
        Relationships: []
      }
      modelos_laudo_usuario: {
        Row: {
          base: string
          created_at: string
          id: string
          inferencia: boolean
          nome: string
          secoes: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base: string
          created_at?: string
          id?: string
          inferencia: boolean
          nome: string
          secoes?: NonNullable<Json>
          user_id: string
        }
        Update: {
          base?: string
          created_at?: string
          id?: string
          inferencia?: boolean
          nome?: string
          secoes?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      onboarding_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          current_step: number
          first_laudo_id: string | null
          id: string
          step1_completed_at: string | null
          step2_completed_at: string | null
          step3_completed_at: string | null
          step4_completed_at: string | null
          time_saved_seconds: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          current_step?: number
          first_laudo_id?: string | null
          id?: string
          step1_completed_at?: string | null
          step2_completed_at?: string | null
          step3_completed_at?: string | null
          step4_completed_at?: string | null
          time_saved_seconds?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          current_step?: number
          first_laudo_id?: string | null
          id?: string
          step1_completed_at?: string | null
          step2_completed_at?: string | null
          step3_completed_at?: string | null
          step4_completed_at?: string | null
          time_saved_seconds?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          display_color: string | null
          email: string
          expires_at: string
          full_name: string | null
          id: string
          invited_by: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          status: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          display_color?: string | null
          email: string
          expires_at?: string
          full_name?: string | null
          id?: string
          invited_by: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: string
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          display_color?: string | null
          email?: string
          expires_at?: string
          full_name?: string | null
          id?: string
          invited_by?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          display_color: string | null
          display_name: string | null
          id: string
          is_active: boolean
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_color?: string | null
          display_name?: string | null
          id?: string
          is_active?: boolean
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_color?: string | null
          display_name?: string | null
          id?: string
          is_active?: boolean
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address: string | null
          created_at: string
          id: string
          logo_url: string | null
          modelo_padrao_id: string | null
          modelo_padrao_travado: boolean
          name: string
          owner_id: string
          phone: string | null
          seats_paid: number
          slug: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          modelo_padrao_id?: string | null
          modelo_padrao_travado?: boolean
          name: string
          owner_id: string
          phone?: string | null
          seats_paid?: number
          slug?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          modelo_padrao_id?: string | null
          modelo_padrao_travado?: boolean
          name?: string
          owner_id?: string
          phone?: string | null
          seats_paid?: number
          slug?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      parceiros: {
        Row: {
          ativo: boolean
          comissao_pct: number
          conta_id: string | null
          created_at: string
          franquia_gratuita: number
          nome: string
          slug: string
          somente_documentacao: boolean
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          comissao_pct?: number
          conta_id?: string | null
          created_at?: string
          franquia_gratuita?: number
          nome: string
          slug: string
          somente_documentacao?: boolean
          tipo: string
        }
        Update: {
          ativo?: boolean
          comissao_pct?: number
          conta_id?: string | null
          created_at?: string
          franquia_gratuita?: number
          nome?: string
          slug?: string
          somente_documentacao?: boolean
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "parceiros_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_documents: {
        Row: {
          ai_analysis: Json | null
          ai_description: string | null
          analyzed_at: string | null
          category: string | null
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          medical_observation: string | null
          notes: string | null
          patient_id: string
          updated_at: string
          uploaded_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          ai_description?: string | null
          analyzed_at?: string | null
          category?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          medical_observation?: string | null
          notes?: string | null
          patient_id: string
          updated_at?: string
          uploaded_at?: string
          user_id: string
        }
        Update: {
          ai_analysis?: Json | null
          ai_description?: string | null
          analyzed_at?: string | null
          category?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          medical_observation?: string | null
          notes?: string | null
          patient_id?: string
          updated_at?: string
          uploaded_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          ai_extracted_fields: string[] | null
          alcohol: boolean | null
          allergies: string[] | null
          birth_date: string | null
          chief_complaint: string | null
          clinical_history: string | null
          clinical_notes: string | null
          comorbidities: string[] | null
          cpf: string | null
          cpf_hash: string | null
          created_at: string
          email: string | null
          external_id: string | null
          family_history: string | null
          id: string
          medications: string[] | null
          name: string
          notes: string | null
          organization_id: string | null
          phone: string | null
          sex: string | null
          smoking: boolean | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_extracted_fields?: string[] | null
          alcohol?: boolean | null
          allergies?: string[] | null
          birth_date?: string | null
          chief_complaint?: string | null
          clinical_history?: string | null
          clinical_notes?: string | null
          comorbidities?: string[] | null
          cpf?: string | null
          cpf_hash?: never
          created_at?: string
          email?: string | null
          external_id?: string | null
          family_history?: string | null
          id?: string
          medications?: string[] | null
          name: string
          notes?: string | null
          organization_id?: string | null
          phone?: string | null
          sex?: string | null
          smoking?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_extracted_fields?: string[] | null
          alcohol?: boolean | null
          allergies?: string[] | null
          birth_date?: string | null
          chief_complaint?: string | null
          clinical_history?: string | null
          clinical_notes?: string | null
          comorbidities?: string[] | null
          cpf?: string | null
          cpf_hash?: never
          created_at?: string
          email?: string | null
          external_id?: string | null
          family_history?: string | null
          id?: string
          medications?: string[] | null
          name?: string
          notes?: string | null
          organization_id?: string | null
          phone?: string | null
          sex?: string | null
          smoking?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      preferencias_documento: {
        Row: {
          cabecalho: boolean
          corpo: number
          fonte: string
          logo: boolean
          margem_inferior: number
          margem_lateral: number
          margem_superior: number
          papel_timbrado: string | null
          rodape: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cabecalho?: boolean
          corpo?: number
          fonte?: string
          logo?: boolean
          margem_inferior?: number
          margem_lateral?: number
          margem_superior?: number
          papel_timbrado?: string | null
          rodape?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          cabecalho?: boolean
          corpo?: number
          fonte?: string
          logo?: boolean
          margem_inferior?: number
          margem_lateral?: number
          margem_superior?: number
          papel_timbrado?: string | null
          rodape?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          ai_generated: boolean
          created_at: string
          group_id: string | null
          id: string
          items: NonNullable<Json>
          laudo_id: string | null
          notes: string | null
          patient_dob: string | null
          patient_id_external: string | null
          patient_name: string
          patient_sex: string | null
          pdf_url: string | null
          status: string
          tipo_receita: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          created_at?: string
          group_id?: string | null
          id?: string
          items?: NonNullable<Json>
          laudo_id?: string | null
          notes?: string | null
          patient_dob?: string | null
          patient_id_external?: string | null
          patient_name: string
          patient_sex?: string | null
          pdf_url?: string | null
          status?: string
          tipo_receita?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_generated?: boolean
          created_at?: string
          group_id?: string | null
          id?: string
          items?: NonNullable<Json>
          laudo_id?: string | null
          notes?: string | null
          patient_dob?: string | null
          patient_id_external?: string | null
          patient_name?: string
          patient_sex?: string | null
          pdf_url?: string | null
          status?: string
          tipo_receita?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_laudo_id_fkey"
            columns: ["laudo_id"]
            isOneToOne: false
            referencedRelation: "laudos"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          clinic_name: string | null
          conselho: string | null
          consultas_gratuitas_usadas: number
          convenio_origem: string | null
          created_at: string
          crm: string | null
          crm_uf: string | null
          email: string
          email_public: string | null
          especialidade: string | null
          especialidade_outra: string | null
          fbc: string | null
          fbclid: string | null
          fbp: string | null
          franquia_total: number
          full_name: string | null
          gclid: string | null
          id: string
          landing_page: string | null
          lgpd_consent_date: string | null
          lgpd_consent_given: boolean | null
          lgpd_consent_ip: string | null
          lgpd_consent_version: string | null
          logo_url: string | null
          mm_lp: string | null
          modelo_padrao_id: string | null
          parceiro_slug: string | null
          perfil_completo_em: string | null
          phone: string | null
          plan_inicial: string | null
          prescription_footer_text: string | null
          registro_numero: string | null
          registro_uf: string | null
          signature_image_url: string | null
          sindmepa_confirmado_em: string | null
          sindmepa_consentimento_em: string | null
          sindmepa_consentimento_ip: string | null
          sindmepa_consentimento_versao: string | null
          sindmepa_cpf: string | null
          sindmepa_status: string | null
          specialty: string | null
          stamp_image_url: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          clinic_name?: string | null
          conselho?: string | null
          consultas_gratuitas_usadas?: number
          convenio_origem?: string | null
          created_at?: string
          crm?: string | null
          crm_uf?: string | null
          email: string
          email_public?: string | null
          especialidade?: string | null
          especialidade_outra?: string | null
          fbc?: string | null
          fbclid?: string | null
          fbp?: string | null
          franquia_total?: number
          full_name?: string | null
          gclid?: string | null
          id: string
          landing_page?: string | null
          lgpd_consent_date?: string | null
          lgpd_consent_given?: boolean | null
          lgpd_consent_ip?: string | null
          lgpd_consent_version?: string | null
          logo_url?: string | null
          mm_lp?: string | null
          modelo_padrao_id?: string | null
          parceiro_slug?: string | null
          perfil_completo_em?: string | null
          phone?: string | null
          plan_inicial?: string | null
          prescription_footer_text?: string | null
          registro_numero?: string | null
          registro_uf?: string | null
          signature_image_url?: string | null
          sindmepa_confirmado_em?: string | null
          sindmepa_consentimento_em?: string | null
          sindmepa_consentimento_ip?: string | null
          sindmepa_consentimento_versao?: string | null
          sindmepa_cpf?: string | null
          sindmepa_status?: string | null
          specialty?: string | null
          stamp_image_url?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          clinic_name?: string | null
          conselho?: string | null
          consultas_gratuitas_usadas?: number
          convenio_origem?: string | null
          created_at?: string
          crm?: string | null
          crm_uf?: string | null
          email?: string
          email_public?: string | null
          especialidade?: string | null
          especialidade_outra?: string | null
          fbc?: string | null
          fbclid?: string | null
          fbp?: string | null
          franquia_total?: number
          full_name?: string | null
          gclid?: string | null
          id?: string
          landing_page?: string | null
          lgpd_consent_date?: string | null
          lgpd_consent_given?: boolean | null
          lgpd_consent_ip?: string | null
          lgpd_consent_version?: string | null
          logo_url?: string | null
          mm_lp?: string | null
          modelo_padrao_id?: string | null
          parceiro_slug?: string | null
          perfil_completo_em?: string | null
          phone?: string | null
          plan_inicial?: string | null
          prescription_footer_text?: string | null
          registro_numero?: string | null
          registro_uf?: string | null
          signature_image_url?: string | null
          sindmepa_confirmado_em?: string | null
          sindmepa_consentimento_em?: string | null
          sindmepa_consentimento_ip?: string | null
          sindmepa_consentimento_versao?: string | null
          sindmepa_cpf?: string | null
          sindmepa_status?: string | null
          specialty?: string | null
          stamp_image_url?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_parceiro_slug_fkey"
            columns: ["parceiro_slug"]
            isOneToOne: false
            referencedRelation: "parceiros"
            referencedColumns: ["slug"]
          },
        ]
      }
      specialty_templates: {
        Row: {
          created_at: string | null
          display_name: string
          extraction_fields: NonNullable<Json>
          id: string
          is_default: boolean | null
          sections: NonNullable<Json>
          specialty: string
          system_prompt: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_name: string
          extraction_fields?: NonNullable<Json>
          id?: string
          is_default?: boolean | null
          sections?: NonNullable<Json>
          specialty: string
          system_prompt: string
        }
        Update: {
          created_at?: string | null
          display_name?: string
          extraction_fields?: NonNullable<Json>
          id?: string
          is_default?: boolean | null
          sections?: NonNullable<Json>
          specialty?: string
          system_prompt?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount_cents: number | null
          billing_cycle: string
          billing_interval: string | null
          created_at: string
          currency: string | null
          current_period_end: string
          current_period_start: string
          external_payment_id: string | null
          id: string
          payment_provider: string | null
          plan: Database["public"]["Enums"]["plan_type"]
          plan_origem: string | null
          quota_used: number | null
          remaining_starter_credits: number | null
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          trial_start: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          billing_cycle?: string
          billing_interval?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string
          current_period_start?: string
          external_payment_id?: string | null
          id?: string
          payment_provider?: string | null
          plan?: Database["public"]["Enums"]["plan_type"]
          plan_origem?: string | null
          quota_used?: number | null
          remaining_starter_credits?: number | null
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          billing_cycle?: string
          billing_interval?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string
          current_period_start?: string
          external_payment_id?: string | null
          id?: string
          payment_provider?: string | null
          plan?: Database["public"]["Enums"]["plan_type"]
          plan_origem?: string | null
          quota_used?: number | null
          remaining_starter_credits?: number | null
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      teleconsulta_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          participant_role: string
          payload: Json | null
          teleconsulta_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          participant_role: string
          payload?: Json | null
          teleconsulta_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          participant_role?: string
          payload?: Json | null
          teleconsulta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teleconsulta_events_teleconsulta_id_fkey"
            columns: ["teleconsulta_id"]
            isOneToOne: false
            referencedRelation: "teleconsultas"
            referencedColumns: ["id"]
          },
        ]
      }
      teleconsulta_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          sender_name: string
          sender_role: string
          teleconsulta_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          sender_name: string
          sender_role: string
          teleconsulta_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          sender_name?: string
          sender_role?: string
          teleconsulta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teleconsulta_messages_teleconsulta_id_fkey"
            columns: ["teleconsulta_id"]
            isOneToOne: false
            referencedRelation: "teleconsultas"
            referencedColumns: ["id"]
          },
        ]
      }
      teleconsultas: {
        Row: {
          appointment_id: string | null
          chief_complaint: string | null
          created_at: string
          created_by: string
          daily_room_id: string | null
          diagnosis_summary: string | null
          doctor_consent_at: string | null
          doctor_id: string
          doctor_token: string | null
          duration_seconds: number | null
          ended_at: string | null
          id: string
          laudo_id: string | null
          notes_during_call: string | null
          organization_id: string
          patient_consent_at: string | null
          patient_consent_ip: string | null
          patient_cpf: string | null
          patient_cpf_hash: string | null
          patient_email: string | null
          patient_id: string | null
          patient_name: string
          patient_phone: string | null
          patient_token: string | null
          prescription_during_call: Json | null
          room_name: string
          room_opened_at: string | null
          room_url: string
          scheduled_at: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["teleconsulta_status"]
          transcript_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          chief_complaint?: string | null
          created_at?: string
          created_by: string
          daily_room_id?: string | null
          diagnosis_summary?: string | null
          doctor_consent_at?: string | null
          doctor_id: string
          doctor_token?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          laudo_id?: string | null
          notes_during_call?: string | null
          organization_id: string
          patient_consent_at?: string | null
          patient_consent_ip?: string | null
          patient_cpf?: string | null
          patient_cpf_hash?: never
          patient_email?: string | null
          patient_id?: string | null
          patient_name: string
          patient_phone?: string | null
          patient_token?: string | null
          prescription_during_call?: Json | null
          room_name: string
          room_opened_at?: string | null
          room_url: string
          scheduled_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["teleconsulta_status"]
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          chief_complaint?: string | null
          created_at?: string
          created_by?: string
          daily_room_id?: string | null
          diagnosis_summary?: string | null
          doctor_consent_at?: string | null
          doctor_id?: string
          doctor_token?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          laudo_id?: string | null
          notes_during_call?: string | null
          organization_id?: string
          patient_consent_at?: string | null
          patient_consent_ip?: string | null
          patient_cpf?: string | null
          patient_cpf_hash?: never
          patient_email?: string | null
          patient_id?: string | null
          patient_name?: string
          patient_phone?: string | null
          patient_token?: string | null
          prescription_during_call?: Json | null
          room_name?: string
          room_opened_at?: string | null
          room_url?: string
          scheduled_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["teleconsulta_status"]
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      triagens_hantavirus: {
        Row: {
          analise_ia: string | null
          analise_imagem_ia: string | null
          classificacao_risco: string | null
          created_at: string
          created_by: string
          descricao_sintomas: string | null
          diferenciais_ia: string[] | null
          doctor_id: string
          fatores_epidemiologicos: NonNullable<Json>
          id: string
          imagens_manchas: string[]
          organization_id: string
          patient_cpf: string | null
          patient_id: string | null
          patient_name: string
          probabilidade_hantavirus: number | null
          recomendacoes_ia: string[] | null
          sintomas: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          analise_ia?: string | null
          analise_imagem_ia?: string | null
          classificacao_risco?: string | null
          created_at?: string
          created_by: string
          descricao_sintomas?: string | null
          diferenciais_ia?: string[] | null
          doctor_id: string
          fatores_epidemiologicos?: NonNullable<Json>
          id?: string
          imagens_manchas?: string[]
          organization_id: string
          patient_cpf?: string | null
          patient_id?: string | null
          patient_name: string
          probabilidade_hantavirus?: number | null
          recomendacoes_ia?: string[] | null
          sintomas?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          analise_ia?: string | null
          analise_imagem_ia?: string | null
          classificacao_risco?: string | null
          created_at?: string
          created_by?: string
          descricao_sintomas?: string | null
          diferenciais_ia?: string[] | null
          doctor_id?: string
          fatores_epidemiologicos?: NonNullable<Json>
          id?: string
          imagens_manchas?: string[]
          organization_id?: string
          patient_cpf?: string | null
          patient_id?: string | null
          patient_name?: string
          probabilidade_hantavirus?: number | null
          recomendacoes_ia?: string[] | null
          sintomas?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "triagens_hantavirus_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triagens_hantavirus_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          chat: number
          laudos: number
          month: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat?: number
          laudos?: number
          month: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chat?: number
          laudos?: number
          month?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_organization_invite: { Args: { _token: string }; Returns: Json }
      accept_terms: {
        Args: {
          p_full_name: string
          p_items: Json
          p_text_sha256: string
          p_version: string
        }
        Returns: Json
      }
      admin_audit_actions: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          entity: string
        }[]
      }
      admin_audit_feed: {
        Args: {
          p_action?: string
          p_entity?: string
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_to?: string
        }
        Returns: Json
      }
      admin_business_metrics: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      admin_calc_mrr: { Args: Record<PropertyKey, never>; Returns: number }
      admin_change_plan: {
        Args: { p_actor: string; p_plan: string; p_user_id: string }
        Returns: Json
      }
      admin_extend_trial: {
        Args: { p_actor: string; p_days: number; p_user_id: string }
        Returns: Json
      }
      admin_financial_summary: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      admin_grant_courtesy: {
        Args: {
          p_actor: string
          p_days: number
          p_plan: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_list_users: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_plan?: string
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: Json
      }
      admin_log_action: {
        Args: {
          p_action: string
          p_diff?: Json
          p_entity: string
          p_entity_id: string
          p_ip?: string
          p_user_agent?: string
        }
        Returns: string
      }
      admin_parceiro_vincular_conta: {
        Args: { p_actor: string; p_email: string; p_slug: string }
        Returns: Json
      }
      admin_parceiros_lista: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_revenue_series: {
        Args: { p_from: string; p_granularity?: string; p_to: string }
        Returns: {
          active_subs: number
          bucket: string
          mrr: number
          new_subs: number
        }[]
      }
      admin_set_subscription_status: {
        Args: {
          p_actor: string
          p_reason: string
          p_status: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_signup_series: {
        Args: { p_from: string; p_granularity?: string; p_to: string }
        Returns: Json
      }
      admin_subscription_breakdown: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_trial_conversion: {
        Args: { p_from: string; p_to: string }
        Returns: number
      }
      admin_user_360: { Args: { p_user_id: string }; Returns: Json }
      check_and_consume_quota:
        | { Args: Record<PropertyKey, never>; Returns: Json }
        | { Args: { p_user_id: string }; Returns: Json }
      consume_free_chat: { Args: { p_user_id: string }; Returns: Json }
      count_active_org_members: { Args: { _org_id: string }; Returns: number }
      criar_laudo_demonstracao: {
        Args: { p_transcript: string }
        Returns: string
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      encrypt_cpf: { Args: { cpf_plain: string }; Returns: string }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      free_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      fundador_vagas: { Args: Record<PropertyKey, never>; Returns: Json }
      get_agenda_metrics: {
        Args: {
          p_doctor_id?: string
          p_end: string
          p_organization_id: string
          p_start: string
        }
        Returns: Json
      }
      get_invite_preview: { Args: { _token: string }; Returns: Json }
      get_quota_status:
        | { Args: Record<PropertyKey, never>; Returns: Json }
        | { Args: { p_user_id: string }; Returns: Json }
      get_teleconsulta_for_patient: {
        Args: { p_id: string; p_token: string }
        Returns: {
          chief_complaint: string
          doctor_consent_at: string
          id: string
          patient_consent_at: string
          patient_email: string
          patient_name: string
          patient_token: string
          room_url: string
          scheduled_at: string
          status: Database["public"]["Enums"]["teleconsulta_status"]
        }[]
      }
      get_teleconsulta_status_for_patient: {
        Args: { p_id: string; p_token: string }
        Returns: Database["public"]["Enums"]["teleconsulta_status"]
      }
      get_user_organizations: { Args: { _user_id: string }; Returns: string[] }
      has_feature_access: {
        Args: { _feature_key: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_user: { Args: { _user_id: string }; Returns: boolean }
      is_billing_admin: { Args: { _user_id: string }; Returns: boolean }
      is_invited_doctor: { Args: { _user_id: string }; Returns: boolean }
      is_org_creator: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_owner: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_paid_user: { Args: { p_user_id: string }; Returns: boolean }
      log_audit_action: {
        Args: {
          p_action: string
          p_diff?: Json
          p_entity: string
          p_entity_id: string
        }
        Returns: string
      }
      log_document_activity: {
        Args: {
          p_action: string
          p_content_hash?: string
          p_details?: Json
          p_entity: string
          p_entity_id?: string
        }
        Returns: string
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      parceiro_metricas: { Args: { p_slug: string }; Returns: Json }
      parceiro_painel: { Args: Record<PropertyKey, never>; Returns: Json }
      parceiro_somente_documentacao: {
        Args: { _user_id: string }
        Returns: boolean
      }
      patient_list_teleconsulta_messages: {
        Args: { p_id: string; p_token: string }
        Returns: {
          content: string
          created_at: string
          id: string
          sender_name: string
          sender_role: string
          teleconsulta_id: string
        }[]
      }
      patient_send_teleconsulta_message: {
        Args: { p_content: string; p_id: string; p_token: string }
        Returns: string
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      register_patient_consent: {
        Args: { p_consent_at?: string; p_consent_ip?: string; p_id: string }
        Returns: boolean
      }
      request_client_ip: { Args: Record<PropertyKey, never>; Returns: string }
      request_user_agent: { Args: Record<PropertyKey, never>; Returns: string }
      search_medications: {
        Args: { cid?: string; q?: string }
        Returns: {
          anvisa_situacao: string
          anvisa_titular: string
          anvisa_verificado_em: string
          apresentacao: string
          cid10_relacionados: string[]
          classe_terapeutica: string
          concentracao: string
          contraindicacoes: string
          forma_farmaceutica: string
          id: string
          indicacoes: string
          is_parceiro: boolean
          laboratorio: string
          nome_comercial: string
          parceiro_nome: string
          posologia_referencia: string
          principio_ativo: string
          recomendado_cid: boolean
          registro_anvisa: string
          tarja: string
          tipo_receita: string
          via_administracao: string
        }[]
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      app_role:
        | "admin"
        | "user"
        | "super_admin"
        | "finance"
        | "support"
        | "sales"
      appointment_source: "internal" | "online"
      appointment_status:
        | "scheduled"
        | "confirmed"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "no_show"
      org_role: "owner" | "doctor" | "staff"
      plan_type: "STARTER" | "PRO" | "CLINIC"
      subscription_status:
        | "ACTIVE"
        | "PAST_DUE"
        | "CANCELED"
        | "TRIALING"
        | "PENDING_CHECKOUT"
        | "INACTIVE"
        | "EXPIRED"
      teleconsulta_status:
        | "agendada"
        | "sala_aberta"
        | "em_andamento"
        | "concluida"
        | "cancelada"
        | "nao_compareceu"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "super_admin", "finance", "support", "sales"],
      appointment_source: ["internal", "online"],
      appointment_status: [
        "scheduled",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
        "no_show",
      ],
      org_role: ["owner", "doctor", "staff"],
      plan_type: ["STARTER", "PRO", "CLINIC"],
      subscription_status: [
        "ACTIVE",
        "PAST_DUE",
        "CANCELED",
        "TRIALING",
        "PENDING_CHECKOUT",
        "INACTIVE",
        "EXPIRED",
      ],
      teleconsulta_status: [
        "agendada",
        "sala_aberta",
        "em_andamento",
        "concluida",
        "cancelada",
        "nao_compareceu",
      ],
    },
  },
} as const
