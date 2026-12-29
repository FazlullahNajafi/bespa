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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_grants: {
        Row: {
          geo_unit_id: string
          granted_at: string
          granted_by: string | null
          id: string
          note: string | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          geo_unit_id: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          note?: string | null
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          geo_unit_id?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          note?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_grants_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_grants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_grants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          code: string
          created_at: string
          id: string
          passenger_id: string
          phone: string | null
          pickup_note: string | null
          seat_nos: number[]
          status: Database["public"]["Enums"]["booking_status"]
          trip_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          passenger_id: string
          phone?: string | null
          pickup_note?: string | null
          seat_nos: number[]
          status?: Database["public"]["Enums"]["booking_status"]
          trip_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          passenger_id?: string
          phone?: string | null
          pickup_note?: string | null
          seat_nos?: number[]
          status?: Database["public"]["Enums"]["booking_status"]
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      constituencies: {
        Row: {
          council: string
          councillor_name: string | null
          councillor_party: string | null
          councillor_phone: string | null
          councillor_photo: string | null
          created_at: string
          id: string
          name: string
          number: number
          reserved_for_women: boolean
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          council: string
          councillor_name?: string | null
          councillor_party?: string | null
          councillor_phone?: string | null
          councillor_photo?: string | null
          created_at?: string
          id?: string
          name: string
          number: number
          reserved_for_women?: boolean
          source: string
          updated_at?: string
        }
        Update: {
          council?: string
          councillor_name?: string | null
          councillor_party?: string | null
          councillor_phone?: string | null
          councillor_photo?: string | null
          created_at?: string
          id?: string
          name?: string
          number?: number
          reserved_for_women?: boolean
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      constituency_villages: {
        Row: {
          constituency_id: string
          geo_unit_id: string
          halqa_id: string | null
        }
        ComputedFields: never
        Insert: {
          constituency_id: string
          geo_unit_id: string
          halqa_id?: string | null
        }
        Update: {
          constituency_id?: string
          geo_unit_id?: string
          halqa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "constituency_villages_constituency_id_fkey"
            columns: ["constituency_id"]
            isOneToOne: false
            referencedRelation: "constituencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "constituency_villages_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "constituency_villages_halqa_id_fkey"
            columns: ["halqa_id"]
            isOneToOne: false
            referencedRelation: "halqas"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_access_log: {
        Row: {
          accessed_at: string
          id: number
          subject_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          id?: number
          subject_id: string
          viewer_id: string
        }
        Update: {
          accessed_at?: string
          id?: number
          subject_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_access_log_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_access_log_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_access_log_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_access_log_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          created_at: string
          expo_token: string
          id: string
          last_seen_at: string
          locale: string | null
          platform: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expo_token: string
          id?: string
          last_seen_at?: string
          locale?: string | null
          platform?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expo_token?: string
          id?: string
          last_seen_at?: string
          locale?: string | null
          platform?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      digilocker_sessions: {
        Row: {
          created_at: string
          failure: string | null
          finished_at: string | null
          session_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failure?: string | null
          finished_at?: string | null
          session_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          failure?: string | null
          finished_at?: string | null
          session_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "digilocker_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digilocker_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_documents: {
        Row: {
          issuer_meta: Json | null
          kind: Database["public"]["Enums"]["driver_doc_kind"]
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["mod_status"]
          storage_path: string
          submitted_at: string
          user_id: string
          verified_via:
            | Database["public"]["Enums"]["doc_verification_source"]
            | null
        }
        ComputedFields: never
        Insert: {
          issuer_meta?: Json | null
          kind: Database["public"]["Enums"]["driver_doc_kind"]
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mod_status"]
          storage_path: string
          submitted_at?: string
          user_id: string
          verified_via?:
            | Database["public"]["Enums"]["doc_verification_source"]
            | null
        }
        Update: {
          issuer_meta?: Json | null
          kind?: Database["public"]["Enums"]["driver_doc_kind"]
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mod_status"]
          storage_path?: string
          submitted_at?: string
          user_id?: string
          verified_via?:
            | Database["public"]["Enums"]["doc_verification_source"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_documents_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_documents_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          category: Database["public"]["Enums"]["event_category"]
          created_at: string
          created_by: string | null
          description: string | null
          ends_on: string | null
          follows_hijri: boolean
          geo_path: unknown
          geo_unit_id: string
          id: string
          starts_on: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["event_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_on?: string | null
          follows_hijri?: boolean
          geo_path: unknown
          geo_unit_id: string
          id?: string
          starts_on: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["event_category"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_on?: string | null
          follows_hijri?: boolean
          geo_path?: unknown
          geo_unit_id?: string
          id?: string
          starts_on?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_images: {
        Row: {
          banner_position: number | null
          caption: string | null
          created_at: string
          geo_path: unknown
          geo_unit_id: string
          id: string
          kind: Database["public"]["Enums"]["gallery_kind"]
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["mod_status"]
          storage_path: string
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          banner_position?: number | null
          caption?: string | null
          created_at?: string
          geo_path: unknown
          geo_unit_id: string
          id?: string
          kind?: Database["public"]["Enums"]["gallery_kind"]
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mod_status"]
          storage_path: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          banner_position?: number | null
          caption?: string | null
          created_at?: string
          geo_path?: unknown
          geo_unit_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["gallery_kind"]
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mod_status"]
          storage_path?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_images_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_images_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_images_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_images_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_images_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      geo_units: {
        Row: {
          centroid: unknown
          created_at: string
          id: string
          lgd_code: string | null
          name_bft: string | null
          name_en: string
          name_ur: string | null
          name_ur_draft: string | null
          parent_id: string | null
          path: unknown
          slug: string
          type: Database["public"]["Enums"]["geo_type"]
        }
        ComputedFields: never
        Insert: {
          centroid?: unknown
          created_at?: string
          id?: string
          lgd_code?: string | null
          name_bft?: string | null
          name_en: string
          name_ur?: string | null
          name_ur_draft?: string | null
          parent_id?: string | null
          path: unknown
          slug: string
          type: Database["public"]["Enums"]["geo_type"]
        }
        Update: {
          centroid?: unknown
          created_at?: string
          id?: string
          lgd_code?: string | null
          name_bft?: string | null
          name_en?: string
          name_ur?: string | null
          name_ur_draft?: string | null
          parent_id?: string | null
          path?: unknown
          slug?: string
          type?: Database["public"]["Enums"]["geo_type"]
        }
        Relationships: [
          {
            foreignKeyName: "geo_units_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
        ]
      }
      halqas: {
        Row: {
          constituency_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["halqa_kind"]
          name: string
        }
        ComputedFields: never
        Insert: {
          constituency_id: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["halqa_kind"]
          name: string
        }
        Update: {
          constituency_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["halqa_kind"]
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "halqas_constituency_id_fkey"
            columns: ["constituency_id"]
            isOneToOne: false
            referencedRelation: "constituencies"
            referencedColumns: ["id"]
          },
        ]
      }
      hijri_offset_log: {
        Row: {
          geo_unit_id: string
          id: string
          note: string | null
          offset_days: number
          set_at: string
          set_by: string | null
        }
        ComputedFields: never
        Insert: {
          geo_unit_id: string
          id?: string
          note?: string | null
          offset_days: number
          set_at?: string
          set_by?: string | null
        }
        Update: {
          geo_unit_id?: string
          id?: string
          note?: string | null
          offset_days?: number
          set_at?: string
          set_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hijri_offset_log_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hijri_offset_log_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hijri_offset_log_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hijri_offsets: {
        Row: {
          geo_unit_id: string
          note: string | null
          offset_days: number
          set_at: string
          set_by: string | null
        }
        ComputedFields: never
        Insert: {
          geo_unit_id: string
          note?: string | null
          offset_days?: number
          set_at?: string
          set_by?: string | null
        }
        Update: {
          geo_unit_id?: string
          note?: string | null
          offset_days?: number
          set_at?: string
          set_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hijri_offsets_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: true
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hijri_offsets_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hijri_offsets_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_claims: {
        Row: {
          created_at: string
          expires_at: string
          live_id: string
          passenger_id: string
          people: number
          pickup_note: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          live_id: string
          passenger_id: string
          people?: number
          pickup_note?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          live_id?: string
          passenger_id?: string
          people?: number
          pickup_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_claims_live_id_fkey"
            columns: ["live_id"]
            isOneToOne: false
            referencedRelation: "live_rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_claims_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_claims_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_rides: {
        Row: {
          contact_phone: string | null
          driver_id: string
          ended_at: string | null
          ended_reason: string | null
          expires_at: string
          fare: number | null
          from_label: string
          id: string
          last_accuracy_m: number | null
          last_lat: number | null
          last_lng: number | null
          located_at: string | null
          seats_free: number
          stand_note: string | null
          to_label: string
          vehicle_id: string
          went_live_at: string
        }
        ComputedFields: never
        Insert: {
          contact_phone?: string | null
          driver_id: string
          ended_at?: string | null
          ended_reason?: string | null
          expires_at?: string
          fare?: number | null
          from_label: string
          id?: string
          last_accuracy_m?: number | null
          last_lat?: number | null
          last_lng?: number | null
          located_at?: string | null
          seats_free: number
          stand_note?: string | null
          to_label: string
          vehicle_id: string
          went_live_at?: string
        }
        Update: {
          contact_phone?: string | null
          driver_id?: string
          ended_at?: string | null
          ended_reason?: string | null
          expires_at?: string
          fare?: number | null
          from_label?: string
          id?: string
          last_accuracy_m?: number | null
          last_lat?: number | null
          last_lng?: number | null
          located_at?: string | null
          seats_free?: number
          stand_note?: string | null
          to_label?: string
          vehicle_id?: string
          went_live_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_rides_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_rides_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_rides_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      notice_sources: {
        Row: {
          disclaimer: string | null
          enabled: boolean
          homepage_url: string | null
          key: string
          label: string
        }
        ComputedFields: never
        Insert: {
          disclaimer?: string | null
          enabled?: boolean
          homepage_url?: string | null
          key: string
          label: string
        }
        Update: {
          disclaimer?: string | null
          enabled?: boolean
          homepage_url?: string | null
          key?: string
          label?: string
        }
        Relationships: []
      }
      notices: {
        Row: {
          body: string
          category: Database["public"]["Enums"]["notice_category"]
          created_at: string
          expires_at: string | null
          fetched_at: string | null
          geo_path: unknown
          geo_unit_id: string
          id: string
          is_pinned: boolean
          published_at: string
          published_by: string | null
          pushed_at: string | null
          source: string
          source_ref: string | null
          source_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category?: Database["public"]["Enums"]["notice_category"]
          created_at?: string
          expires_at?: string | null
          fetched_at?: string | null
          geo_path: unknown
          geo_unit_id: string
          id?: string
          is_pinned?: boolean
          published_at?: string
          published_by?: string | null
          pushed_at?: string | null
          source?: string
          source_ref?: string | null
          source_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          category?: Database["public"]["Enums"]["notice_category"]
          created_at?: string
          expires_at?: string | null
          fetched_at?: string | null
          geo_path?: unknown
          geo_unit_id?: string
          id?: string
          is_pinned?: boolean
          published_at?: string
          published_by?: string | null
          pushed_at?: string | null
          source?: string
          source_ref?: string | null
          source_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notices_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notices_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notices_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notices_source_fkey"
            columns: ["source"]
            isOneToOne: false
            referencedRelation: "notice_sources"
            referencedColumns: ["key"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          data: Json | null
          id: string
          kind: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          kind: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          data?: Json | null
          id?: string
          kind?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      places: {
        Row: {
          category: Database["public"]["Enums"]["place_category"]
          created_at: string
          description: string | null
          geo_path: unknown
          geo_unit_id: string
          id: string
          lat: number | null
          lon: number | null
          name_bft: string | null
          name_en: string
          phone: string | null
          photo_paths: string[]
          point: unknown
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["mod_status"]
          submitted_by: string
          timings: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["place_category"]
          created_at?: string
          description?: string | null
          geo_path: unknown
          geo_unit_id: string
          id?: string
          lat?: never
          lon?: never
          name_bft?: string | null
          name_en: string
          phone?: string | null
          photo_paths: string[]
          point: unknown
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mod_status"]
          submitted_by: string
          timings?: string | null
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["place_category"]
          created_at?: string
          description?: string | null
          geo_path?: unknown
          geo_unit_id?: string
          id?: string
          lat?: never
          lon?: never
          name_bft?: string | null
          name_en?: string
          phone?: string | null
          photo_paths?: string[]
          point?: unknown
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["mod_status"]
          submitted_by?: string
          timings?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "places_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "places_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "places_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "places_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "places_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_settings: {
        Row: {
          in_directory: boolean
          show_avatar: Database["public"]["Enums"]["visibility"]
          show_occupation: Database["public"]["Enums"]["visibility"]
          show_phone: Database["public"]["Enums"]["visibility"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          in_directory?: boolean
          show_avatar?: Database["public"]["Enums"]["visibility"]
          show_occupation?: Database["public"]["Enums"]["visibility"]
          show_phone?: Database["public"]["Enums"]["visibility"]
          user_id: string
        }
        Update: {
          in_directory?: boolean
          show_avatar?: Database["public"]["Enums"]["visibility"]
          show_occupation?: Database["public"]["Enums"]["visibility"]
          show_phone?: Database["public"]["Enums"]["visibility"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          phone: string | null
          phone_verified: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          phone?: string | null
          phone_verified?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          phone?: string | null
          phone_verified?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          avatar_preset: string | null
          bio: string | null
          created_at: string
          driver_docs_asked_at: string | null
          full_name: string
          id: string
          is_active: boolean
          occupation: string | null
          occupation_asked_at: string | null
          panchayat_id: string | null
          privacy_reviewed_at: string | null
          roles: Database["public"]["Enums"]["user_role"][]
          updated_at: string
          village_changed_at: string | null
          village_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          avatar_preset?: string | null
          bio?: string | null
          created_at?: string
          driver_docs_asked_at?: string | null
          full_name?: string
          id: string
          is_active?: boolean
          occupation?: string | null
          occupation_asked_at?: string | null
          panchayat_id?: string | null
          privacy_reviewed_at?: string | null
          roles?: Database["public"]["Enums"]["user_role"][]
          updated_at?: string
          village_changed_at?: string | null
          village_id?: string | null
        }
        Update: {
          avatar_path?: string | null
          avatar_preset?: string | null
          bio?: string | null
          created_at?: string
          driver_docs_asked_at?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          occupation?: string | null
          occupation_asked_at?: string | null
          panchayat_id?: string | null
          privacy_reviewed_at?: string | null
          roles?: Database["public"]["Enums"]["user_role"][]
          updated_at?: string
          village_changed_at?: string | null
          village_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_panchayat_id_fkey"
            columns: ["panchayat_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
        ]
      }
      translation_keys: {
        Row: {
          english: string
          key: string
          note: string | null
          placeholders: string[]
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          english: string
          key: string
          note?: string | null
          placeholders?: string[]
          synced_at?: string
        }
        Update: {
          english?: string
          key?: string
          note?: string | null
          placeholders?: string[]
          synced_at?: string
        }
        Relationships: []
      }
      translations: {
        Row: {
          key: string
          locale: string
          text: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          locale: string
          text: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          key?: string
          locale?: string
          text?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "translations_key_fkey"
            columns: ["key"]
            isOneToOne: false
            referencedRelation: "translation_keys"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "translations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "translations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_seats: {
        Row: {
          booking_id: string | null
          held_by: string | null
          hold_expires_at: string | null
          seat_no: number
          status: Database["public"]["Enums"]["seat_status"]
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          held_by?: string | null
          hold_expires_at?: string | null
          seat_no: number
          status?: Database["public"]["Enums"]["seat_status"]
          trip_id: string
        }
        Update: {
          booking_id?: string | null
          held_by?: string | null
          hold_expires_at?: string | null
          seat_no?: number
          status?: Database["public"]["Enums"]["seat_status"]
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_seats_held_by_fkey"
            columns: ["held_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_seats_held_by_fkey"
            columns: ["held_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_seats_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          cancel_reason: string | null
          class: Database["public"]["Enums"]["trip_class"]
          contact_phone: string | null
          created_at: string
          departure_date: string
          departure_window: string | null
          driver_id: string
          from_label: string
          id: string
          mode: Database["public"]["Enums"]["trip_mode"]
          pickup_note: string | null
          price_per_seat: number
          seats_total: number
          status: Database["public"]["Enums"]["trip_status"]
          to_label: string
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          class?: Database["public"]["Enums"]["trip_class"]
          contact_phone?: string | null
          created_at?: string
          departure_date: string
          departure_window?: string | null
          driver_id: string
          from_label: string
          id?: string
          mode?: Database["public"]["Enums"]["trip_mode"]
          pickup_note?: string | null
          price_per_seat: number
          seats_total: number
          status?: Database["public"]["Enums"]["trip_status"]
          to_label: string
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          cancel_reason?: string | null
          class?: Database["public"]["Enums"]["trip_class"]
          contact_phone?: string | null
          created_at?: string
          departure_date?: string
          departure_window?: string | null
          driver_id?: string
          from_label?: string
          id?: string
          mode?: Database["public"]["Enums"]["trip_mode"]
          pickup_note?: string | null
          price_per_seat?: number
          seats_total?: number
          status?: Database["public"]["Enums"]["trip_status"]
          to_label?: string
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          registration: string | null
          seats: number
          type: Database["public"]["Enums"]["vehicle_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          registration?: string | null
          seats: number
          type: Database["public"]["Enums"]["vehicle_type"]
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          registration?: string | null
          seats?: number
          type?: Database["public"]["Enums"]["vehicle_type"]
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      village_change_log: {
        Row: {
          changed_at: string
          from_village: string | null
          id: number
          to_village: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          from_village?: string | null
          id?: number
          to_village?: string | null
          user_id: string
        }
        Update: {
          changed_at?: string
          from_village?: string | null
          id?: number
          to_village?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_change_log_from_village_fkey"
            columns: ["from_village"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_change_log_to_village_fkey"
            columns: ["to_village"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_change_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_change_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      village_contacts: {
        Row: {
          created_at: string
          created_by: string | null
          designation: string
          geo_path: unknown
          geo_unit_id: string
          id: string
          is_head: boolean
          name: string
          phone: string | null
          photo_path: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          designation: string
          geo_path: unknown
          geo_unit_id: string
          id?: string
          is_head?: boolean
          name: string
          phone?: string | null
          photo_path?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          designation?: string
          geo_path?: unknown
          geo_unit_id?: string
          id?: string
          is_head?: boolean
          name?: string
          phone?: string | null
          photo_path?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_contacts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_contacts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_contacts_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
        ]
      }
      village_profiles: {
        Row: {
          cover_path: string | null
          description: string | null
          geo_path: unknown
          geo_unit_id: string
          history_note: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          description?: string | null
          geo_path: unknown
          geo_unit_id: string
          history_note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cover_path?: string | null
          description?: string | null
          geo_path?: unknown
          geo_unit_id?: string
          history_note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "village_profiles_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: true
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      village_stats: {
        Row: {
          geo_path: unknown
          geo_unit_id: string
          metric_key: string
          source: string
          updated_at: string
          updated_by: string | null
          value: number
          year: number
        }
        ComputedFields: never
        Insert: {
          geo_path: unknown
          geo_unit_id: string
          metric_key: string
          source: string
          updated_at?: string
          updated_by?: string | null
          value: number
          year: number
        }
        Update: {
          geo_path?: unknown
          geo_unit_id?: string
          metric_key?: string
          source?: string
          updated_at?: string
          updated_by?: string | null
          value?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "village_stats_geo_unit_id_fkey"
            columns: ["geo_unit_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_stats_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "directory_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_stats_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      directory_members: {
        Row: {
          avatar_path: string | null
          avatar_preset: string | null
          created_at: string | null
          full_name: string | null
          id: string | null
          occupation: string | null
          panchayat_id: string | null
          phone_available: boolean | null
          roles: Database["public"]["Enums"]["user_role"][] | null
          village_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "profiles_panchayat_id_fkey"
            columns: ["panchayat_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "geo_units"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_find_people: {
        Args: { q: string }
        Returns: {
          email: string
          full_name: string
          grants: number
          id: string
          roles: Database["public"]["Enums"]["user_role"][]
          village: string
        }[]
      }
      admin_grant_role: {
        Args: {
          note?: string
          r: Database["public"]["Enums"]["user_role"]
          target: string
          unit: string
        }
        Returns: string
      }
      admin_list_geo_names: {
        Args: Record<PropertyKey, never>
        Returns: {
          district_name: string
          id: string
          name_en: string
          name_ur: string
          name_ur_draft: string
          parent_name: string
          type: string
        }[]
      }
      admin_list_grants: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          granted_at: string
          granted_by_name: string
          id: string
          note: string
          role: Database["public"]["Enums"]["user_role"]
          unit_id: string
          unit_name: string
          unit_type: string
          user_id: string
          village: string
        }[]
      }
      admin_list_translations: {
        Args: { loc: string; missing_only?: boolean; q?: string }
        Returns: {
          english: string
          key: string
          note: string
          placeholders: string[]
          text: string
          updated_at: string
          updated_by_name: string
        }[]
      }
      admin_list_units: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name_en: string
          path: string
          type: string
        }[]
      }
      admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          admins: number
          drivers: number
          live_now: number
          notices: number
          pending_photos: number
          pending_places: number
          people: number
          villages: number
        }[]
      }
      admin_pending_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          kind: string
          label: string
          storage_path: string
          submitted_by_name: string
          village: string
        }[]
      }
      admin_revoke_grant: { Args: { grant_id: string }; Returns: boolean }
      admin_set_geo_name: {
        Args: { name_ur: string; unit: string }
        Returns: boolean
      }
      admin_set_translation: {
        Args: { k: string; loc: string; phrase?: string }
        Returns: boolean
      }
      admin_translation_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          done: number
          locale: string
          total: number
        }[]
      }
      admins_geo: { Args: { unit: string }; Returns: boolean }
      assert_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      book_seats: {
        Args: {
          phone?: string
          pickup_note?: string
          seat_nos: number[]
          trip: string
        }
        Returns: {
          booking_id: string
          code: string
        }[]
      }
      cancel_booking: { Args: { booking: string }; Returns: undefined }
      cancel_trip: {
        Args: { reason: string; trip: string }
        Returns: undefined
      }
      claim_live_seat: {
        Args: { live: string; people?: number; pickup_note?: string }
        Returns: undefined
      }
      clear_live_location: { Args: { live: string }; Returns: undefined }
      confirm_booking: { Args: { booking: string }; Returns: undefined }
      create_trip: {
        Args: {
          contact_phone?: string
          departure_date: string
          departure_window?: string
          from_label: string
          mode?: Database["public"]["Enums"]["trip_mode"]
          pickup_note?: string
          price_per_seat: number
          seats_total: number
          to_label: string
          vehicle: string
        }
        Returns: string
      }
      delete_village_contact: { Args: { p_id: string }; Returns: undefined }
      delete_village_stat: {
        Args: { geo_unit: string; metric_key: string; year: number }
        Returns: undefined
      }
      driver_review_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          kind: Database["public"]["Enums"]["driver_doc_kind"]
          storage_path: string
          submitted_at: string
          user_id: string
        }[]
      }
      end_live: { Args: { live: string; reason?: string }; Returns: undefined }
      forget_device_token: { Args: { p_token: string }; Returns: undefined }
      forget_my_devices: { Args: { token?: string }; Returns: undefined }
      geo_children: {
        Args: { parent?: string }
        Returns: {
          child_count: number
          has_children: boolean
          id: string
          name_bft: string
          name_en: string
          name_ur: string
          slug: string
          type: Database["public"]["Enums"]["geo_type"]
        }[]
      }
      geo_nearest: {
        Args: { lat: number; lon: number; max_km?: number; village_km?: number }
        Returns: {
          distance_m: number
          has_children: boolean
          id: string
          name_bft: string
          name_en: string
          name_ur: string
          slug: string
          type: Database["public"]["Enums"]["geo_type"]
        }[]
      }
      get_member_contact: {
        Args: { member_id: string }
        Returns: {
          phone: string
          phone_verified: boolean
        }[]
      }
      go_live: {
        Args: {
          contact_phone?: string
          fare?: number
          from_label: string
          seats_free: number
          stand_note?: string
          to_label: string
          vehicle: string
        }
        Returns: string
      }
      has_role: {
        Args: { r: Database["public"]["Enums"]["user_role"] }
        Returns: boolean
      }
      hijri_offset_history: {
        Args: { unit: string }
        Returns: {
          note: string
          offset_days: number
          set_at: string
          set_by_name: string
        }[]
      }
      hold_seats: {
        Args: { seat_nos: number[]; trip: string }
        Returns: number[]
      }
      import_official_notice: {
        Args: {
          p_category?: Database["public"]["Enums"]["notice_category"]
          p_expires_at?: string
          p_geo_path: string
          p_published_at?: string
          p_source: string
          p_source_ref: string
          p_source_url: string
          p_title: string
        }
        Returns: string
      }
      is_phone_verified: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_verified_driver: { Args: { uid?: string }; Returns: boolean }
      live_board: {
        Args: Record<PropertyKey, never>
        Returns: {
          accuracy_m: number
          claimed: number
          contact: string
          driver_id: string
          driver_name: string
          expires_at: string
          fare: number
          from_label: string
          id: string
          lat: number
          lng: number
          located_at: string
          registration: string
          seats_free: number
          stand_note: string
          to_label: string
          vehicle: Database["public"]["Enums"]["vehicle_type"]
          went_live_at: string
        }[]
      }
      mark_driver_docs_asked: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      my_admin_units: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name_en: string
          role: Database["public"]["Enums"]["user_role"]
          type: Database["public"]["Enums"]["geo_type"]
        }[]
      }
      my_constituency: {
        Args: Record<PropertyKey, never>
        Returns: {
          council: string
          councillor_name: string
          councillor_party: string
          councillor_phone: string
          councillor_photo: string
          halqa: string
          id: string
          name: string
          number: number
          source: string
        }[]
      }
      my_hijri_offset: { Args: Record<PropertyKey, never>; Returns: number }
      my_live_defaults: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_fare: number
          last_from: string
          last_stand: string
          last_to: string
          recent_fares: number[]
          recent_stands: string[]
        }[]
      }
      my_village: { Args: Record<PropertyKey, never>; Returns: string }
      my_village_path: { Args: Record<PropertyKey, never>; Returns: unknown }
      my_weather_point: {
        Args: Record<PropertyKey, never>
        Returns: {
          exact: boolean
          lat: number
          lon: number
          place: string
        }[]
      }
      notice_push_queue: {
        Args: { max_age_days?: number }
        Returns: {
          category: Database["public"]["Enums"]["notice_category"]
          expo_token: string
          locale: string
          notice_id: string
          title: string
          user_id: string
        }[]
      }
      places_near: {
        Args: {
          category: Database["public"]["Enums"]["place_category"]
          lat: number
          lon: number
          radius_m?: number
        }
        Returns: {
          distance_m: number
          id: string
          name_en: string
        }[]
      }
      publish_event: {
        Args: {
          category: Database["public"]["Enums"]["event_category"]
          description?: string
          ends_on?: string
          follows_hijri?: boolean
          geo_unit: string
          starts_on: string
          title: string
        }
        Returns: string
      }
      publish_notice: {
        Args: {
          body: string
          category?: Database["public"]["Enums"]["notice_category"]
          expires_at?: string
          geo_unit: string
          is_pinned?: boolean
          title: string
        }
        Returns: string
      }
      publish_village_contact: {
        Args: {
          designation: string
          geo_unit: string
          name: string
          phone?: string
          sort_order?: number
        }
        Returns: string
      }
      record_digilocker_licence: {
        Args: {
          driver: string
          meta: Json
          session: string
          storage_path: string
        }
        Returns: undefined
      }
      record_notice_push: { Args: { p_notice_id: string }; Returns: number }
      register_my_device: {
        Args: { locale?: string; platform?: string; token: string }
        Returns: undefined
      }
      release_live_claim: { Args: { live: string }; Returns: undefined }
      release_my_holds: { Args: { trip: string }; Returns: undefined }
      review_driver_document: {
        Args: {
          approve: boolean
          driver: string
          kind: Database["public"]["Enums"]["driver_doc_kind"]
          reason?: string
        }
        Returns: undefined
      }
      review_gallery_image: {
        Args: { approve: boolean; image_id: string; reason?: string }
        Returns: undefined
      }
      review_place: {
        Args: { approve: boolean; place_id: string; reason?: string }
        Returns: undefined
      }
      reviews_drivers: { Args: Record<PropertyKey, never>; Returns: boolean }
      ride_hold_minutes: { Args: Record<PropertyKey, never>; Returns: string }
      save_vehicle: {
        Args: {
          registration?: string
          seats: number
          type: Database["public"]["Enums"]["vehicle_type"]
          vehicle_id?: string
        }
        Returns: string
      }
      set_gallery_kind: {
        Args: {
          image_id: string
          new_kind: Database["public"]["Enums"]["gallery_kind"]
        }
        Returns: undefined
      }
      set_hijri_offset: {
        Args: { days: number; unit: string; why?: string }
        Returns: undefined
      }
      set_live_location: {
        Args: { accuracy_m?: number; lat: number; live: string; lng: number }
        Returns: undefined
      }
      set_live_seats: {
        Args: { live: string; seats_free: number }
        Returns: undefined
      }
      set_my_occupation: { Args: { p_occupation?: string }; Returns: undefined }
      set_my_privacy: {
        Args: {
          in_directory: boolean
          show_avatar: Database["public"]["Enums"]["visibility"]
          show_occupation: Database["public"]["Enums"]["visibility"]
          show_phone: Database["public"]["Enums"]["visibility"]
        }
        Returns: undefined
      }
      set_my_village: {
        Args: { panchayat?: string; village: string }
        Returns: undefined
      }
      set_village_banner: {
        Args: { geo_unit: string; image_ids: string[] }
        Returns: undefined
      }
      set_village_head: {
        Args: { contact: string; photo?: string }
        Returns: undefined
      }
      set_village_profile: {
        Args: {
          cover_path?: string
          description?: string
          geo_unit: string
          history_note?: string
        }
        Returns: undefined
      }
      set_village_stat: {
        Args: {
          geo_unit: string
          metric_key: string
          source: string
          value: number
          year: number
        }
        Returns: undefined
      }
      shares_my_village: { Args: { uid: string }; Returns: boolean }
      submit_driver_document: {
        Args: {
          kind: Database["public"]["Enums"]["driver_doc_kind"]
          storage_path: string
        }
        Returns: undefined
      }
      submit_gallery_image: {
        Args: { caption?: string; geo_unit: string; storage_path: string }
        Returns: string
      }
      submit_place: {
        Args: {
          category: Database["public"]["Enums"]["place_category"]
          description?: string
          duplicate_acknowledged?: boolean
          geo_unit: string
          lat: number
          lon: number
          name_bft?: string
          name_en: string
          phone?: string
          photo_paths: string[]
          timings?: string
        }
        Returns: string
      }
      sync_translation_keys: { Args: { rows: Json }; Returns: number }
      update_village_contact: {
        Args: {
          p_designation: string
          p_id: string
          p_name: string
          p_phone?: string
          p_sort_order?: number
        }
        Returns: undefined
      }
      verified_drivers: {
        Args: { ids: string[] }
        Returns: {
          user_id: string
        }[]
      }
      village_chain: {
        Args: { unit: string }
        Returns: {
          block: string
          district: string
          name_bft: string
          name_en: string
        }[]
      }
      withdraw_event: { Args: { event: string }; Returns: undefined }
      withdraw_gallery_image: { Args: { image_id: string }; Returns: string }
      withdraw_place: { Args: { place_id: string }; Returns: string[] }
    }
    Enums: {
      booking_status:
        | "requested"
        | "confirmed"
        | "cancelled_by_passenger"
        | "cancelled_by_driver"
        | "no_show"
        | "completed"
      doc_verification_source: "admin" | "digilocker"
      driver_doc_kind: "licence" | "permit" | "badge"
      event_category:
        | "religious_islamic"
        | "religious_buddhist"
        | "cultural_local"
        | "national"
        | "civic_local"
      gallery_kind: "place" | "festival" | "general"
      geo_type:
        | "ut"
        | "district"
        | "block"
        | "village"
        | "town"
        | "panchayat"
        | "municipality"
      halqa_kind: "panchayat" | "municipal_ward"
      issue_status:
        | "submitted"
        | "acknowledged"
        | "forwarded"
        | "in_progress"
        | "resolved"
        | "rejected"
        | "reopened"
      mod_status: "pending" | "approved" | "rejected"
      notice_category: "vacation" | "order" | "event" | "alert" | "general"
      place_category:
        | "school"
        | "hospital"
        | "mosque"
        | "imambargah"
        | "khanqah"
        | "government_office"
        | "bank_atm"
        | "water_point"
        | "tourist"
        | "market"
        | "sports"
        | "other"
      seat_kind: "driver" | "window" | "middle" | "aisle" | "folding"
      seat_status: "free" | "held" | "booked" | "blocked"
      trip_class: "long" | "short"
      trip_mode: "shared" | "charter"
      trip_status:
        | "open"
        | "filling"
        | "confirmed"
        | "departed"
        | "completed"
        | "cancelled"
      user_role:
        | "member"
        | "driver"
        | "panchayat_admin"
        | "dept_liaison"
        | "district_admin"
        | "super_admin"
      vehicle_type:
        | "xylo"
        | "innova"
        | "tempo_traveller"
        | "bus_large"
        | "omni"
        | "eeco"
        | "bus_small"
        | "other"
      visibility: "villagers" | "officials" | "nobody"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      booking_status: [
        "requested",
        "confirmed",
        "cancelled_by_passenger",
        "cancelled_by_driver",
        "no_show",
        "completed",
      ],
      doc_verification_source: ["admin", "digilocker"],
      driver_doc_kind: ["licence", "permit", "badge"],
      event_category: [
        "religious_islamic",
        "religious_buddhist",
        "cultural_local",
        "national",
        "civic_local",
      ],
      gallery_kind: ["place", "festival", "general"],
      geo_type: [
        "ut",
        "district",
        "block",
        "village",
        "town",
        "panchayat",
        "municipality",
      ],
      halqa_kind: ["panchayat", "municipal_ward"],
      issue_status: [
        "submitted",
        "acknowledged",
        "forwarded",
        "in_progress",
        "resolved",
        "rejected",
        "reopened",
      ],
      mod_status: ["pending", "approved", "rejected"],
      notice_category: ["vacation", "order", "event", "alert", "general"],
      place_category: [
        "school",
        "hospital",
        "mosque",
        "imambargah",
        "khanqah",
        "government_office",
        "bank_atm",
        "water_point",
        "tourist",
        "market",
        "sports",
        "other",
      ],
      seat_kind: ["driver", "window", "middle", "aisle", "folding"],
      seat_status: ["free", "held", "booked", "blocked"],
      trip_class: ["long", "short"],
      trip_mode: ["shared", "charter"],
      trip_status: [
        "open",
        "filling",
        "confirmed",
        "departed",
        "completed",
        "cancelled",
      ],
      user_role: [
        "member",
        "driver",
        "panchayat_admin",
        "dept_liaison",
        "district_admin",
        "super_admin",
      ],
      vehicle_type: [
        "xylo",
        "innova",
        "tempo_traveller",
        "bus_large",
        "omni",
        "eeco",
        "bus_small",
        "other",
      ],
      visibility: ["villagers", "officials", "nobody"],
    },
  },
} as const
