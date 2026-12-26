// GENERADO desde la base: no editar a mano.
// npx supabase@latest gen types typescript --remote --schema public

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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      businesses: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      customer_movements: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          created_by: string
          customer_id: string
          id: string
          method: string | null
          note: string | null
          sale_id: string | null
          seq: number
          type: string
          void_of: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          created_by: string
          customer_id: string
          id: string
          method?: string | null
          note?: string | null
          sale_id?: string | null
          seq?: never
          type: string
          void_of?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          created_by?: string
          customer_id?: string
          id?: string
          method?: string | null
          note?: string | null
          sale_id?: string | null
          seq?: never
          type?: string
          void_of?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_movements_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "customer_movements_sale_id_business_id_fkey"
            columns: ["sale_id", "business_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "customer_movements_void_of_fkey"
            columns: ["void_of"]
            isOneToOne: true
            referencedRelation: "customer_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          created_by: string
          id: string
          name: string
          note: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          created_by?: string
          id?: string
          name: string
          note?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          note?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          business_id: string
          code: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          permissions: string[]
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          code?: string
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          permissions: string[]
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          business_id?: string
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          permissions?: string[]
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          display_name: string
          id: string
          permissions: string[]
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          display_name: string
          id?: string
          permissions?: string[]
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          display_name?: string
          id?: string
          permissions?: string[]
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      money_movements: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          created_by: string
          id: string
          method: string
          note: string
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          created_by: string
          id: string
          method: string
          note: string
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          created_by?: string
          id?: string
          method?: string
          note?: string
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "money_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      presentations: {
        Row: {
          business_id: string
          created_at: string
          for_purchase: boolean
          for_sale: boolean
          id: string
          name: string
          price: number | null
          product_id: string
          units: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          for_purchase?: boolean
          for_sale?: boolean
          id?: string
          name: string
          price?: number | null
          product_id: string
          units: number
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          for_purchase?: boolean
          for_sale?: boolean
          id?: string
          name?: string
          price?: number | null
          product_id?: string
          units?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentations_product_id_business_id_fkey"
            columns: ["product_id", "business_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      product_costs: {
        Row: {
          average: number
          business_id: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          average: number
          business_id: string
          product_id: string
          updated_at?: string
        }
        Update: {
          average?: number
          business_id?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_costs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_costs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          business_id: string
          created_at: string
          id: string
          min_units: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          business_id: string
          created_at?: string
          id?: string
          min_units?: number
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          business_id?: string
          created_at?: string
          id?: string
          min_units?: number
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_costs: {
        Row: {
          business_id: string
          movement_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          movement_id: string
          total: number
        }
        Update: {
          business_id?: string
          movement_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_costs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_costs_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: true
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          id: string
          supplier: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          id: string
          supplier?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          id?: string
          supplier?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchases_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_costs: {
        Row: {
          business_id: string
          sale_item_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          sale_item_id: string
          total: number
        }
        Update: {
          business_id?: string
          sale_item_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_costs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_costs_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: true
            referencedRelation: "sale_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          business_id: string
          id: string
          list_price: number | null
          presentation: string
          price: number
          product_id: string
          quantity: number
          sale_id: string
          units: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          id?: string
          list_price?: number | null
          presentation: string
          price: number
          product_id: string
          quantity: number
          sale_id: string
          units: number
        }
        Update: {
          business_id?: string
          id?: string
          list_price?: number | null
          presentation?: string
          price?: number
          product_id?: string
          quantity?: number
          sale_id?: string
          units?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_business_id_fkey"
            columns: ["product_id", "business_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_business_id_fkey"
            columns: ["sale_id", "business_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      sales: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          customer_id: string
          discount: number
          id: string
          method: string
          sold_at: string
          store_id: string
          total: number
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          customer_id: string
          discount?: number
          id: string
          method: string
          sold_at: string
          store_id: string
          total: number
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          customer_id?: string
          discount?: number
          id?: string
          method?: string
          sold_at?: string
          store_id?: string
          total?: number
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "sales_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          business_id: string
          counted: number | null
          created_at: string
          created_by: string
          id: string
          note: string | null
          product_id: string
          purchase_id: string | null
          qty: number
          sale_id: string | null
          seq: number
          store_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          counted?: number | null
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          product_id: string
          purchase_id?: string | null
          qty: number
          sale_id?: string | null
          seq?: never
          store_id: string
          type: string
        }
        Update: {
          business_id?: string
          counted?: number | null
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          product_id?: string
          purchase_id?: string | null
          qty?: number
          sale_id?: string | null
          seq?: never
          store_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_business_id_fkey"
            columns: ["product_id", "business_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "stock_movements_purchase_id_business_id_fkey"
            columns: ["purchase_id", "business_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "stock_movements_sale_id_business_id_fkey"
            columns: ["sale_id", "business_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "stock_movements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          business_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      customer_balances: {
        Row: {
          balance: number | null
          business_id: string | null
          customer_id: string | null
          last_movement_at: string | null
          last_payment_at: string | null
          owing_since: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "customer_movements_customer_id_business_id_fkey"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      product_stock: {
        Row: {
          business_id: string | null
          last_count_at: string | null
          product_id: string | null
          units: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_business_id_fkey"
            columns: ["product_id", "business_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
    }
    Functions: {
      create_business: {
        Args: { p_business_name: string; p_display_name: string }
        Returns: string
      }
      create_invitation: {
        Args: { p_business_id: string; p_permissions: string[] }
        Returns: {
          business_id: string
          code: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          permissions: string[]
          used_at: string | null
          used_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      money_balance: {
        Args: { p_business_id: string }
        Returns: {
          cash: number
          transfer: number
        }[]
      }
      money_entries: {
        Args: { p_business_id: string }
        Returns: {
          amount: number
          created_by: string
          detail: string
          happened_at: string
          id: string
          kind: string
          method: string
        }[]
      }
      profit_by_day: {
        Args: { p_business_id: string; p_days: string[] }
        Returns: {
          day: string
          profit: number
          received: number
        }[]
      }
      profit_report: {
        Args: { p_business_id: string; p_from: string; p_to: string }
        Returns: {
          collected: number
          cost: number
          kind: string
          name: string
          no_cost: number
          product_id: string
          units: number
        }[]
      }
      redeem_invitation: {
        Args: { p_code: string; p_display_name: string }
        Returns: string
      }
      register_count: {
        Args: {
          p_counted: number
          p_id: string
          p_note: string
          p_product_id: string
        }
        Returns: number
      }
      register_customer_movement: {
        Args: {
          p_amount: number
          p_customer_id: string
          p_id: string
          p_method: string
          p_note: string
          p_seconds_ago?: number
        }
        Returns: undefined
      }
      register_loss: {
        Args: {
          p_id: string
          p_note: string
          p_product_id: string
          p_type: string
          p_units: number
        }
        Returns: undefined
      }
      register_money: {
        Args: {
          p_amount: number
          p_business_id: string
          p_id: string
          p_method: string
          p_note: string
        }
        Returns: undefined
      }
      register_purchase: {
        Args: {
          p_business_id: string
          p_id: string
          p_items: Json
          p_supplier: string
        }
        Returns: undefined
      }
      register_sale: {
        Args: {
          p_business_id: string
          p_customer_id: string
          p_customer_name: string
          p_discount?: number
          p_id: string
          p_items: Json
          p_method: string
          p_paid?: number
          p_paid_method?: string
          p_seconds_ago?: number
        }
        Returns: undefined
      }
      save_product: {
        Args: {
          p_active: boolean
          p_business_id: string
          p_id: string
          p_min_units: number
          p_name: string
          p_presentations: Json
        }
        Returns: undefined
      }
      set_member_role: {
        Args: { p_member_id: string; p_role: string }
        Returns: undefined
      }
      team_names: {
        Args: { p_business_id: string }
        Returns: {
          display_name: string
          user_id: string
        }[]
      }
      void_customer_movement: {
        Args: { p_id: string; p_movement_id: string }
        Returns: undefined
      }
      void_money: { Args: { p_id: string }; Returns: undefined }
      void_purchase: { Args: { p_id: string }; Returns: undefined }
      void_sale: { Args: { p_id: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
