"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import {
  isValidHexColor,
  type Organization,
  type TenantProfile,
} from "@/lib/bms/types";

interface UserContextValue {
  user: User | null;
  profile: TenantProfile | null;
  organization: Organization | null;
  organizationId: string | null;
  isSuperAdmin: boolean;
  isOrgAdmin: boolean;
  simulatedRole: string | null;
  setSimulatedRole: (role: string | null) => void;
  effectiveRole: string;
  realRole: string;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  profile: null,
  organization: null,
  organizationId: null,
  isSuperAdmin: false,
  isOrgAdmin: false,
  simulatedRole: null,
  setSimulatedRole: () => {},
  effectiveRole: "user",
  realRole: "user",
});

export function UserProvider({
  user: initialUser,
  initialProfile = null,
  initialOrganization = null,
  children,
}: {
  user: User | null;
  initialProfile?: TenantProfile | null;
  initialOrganization?: Organization | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(initialUser);
  const [profile, setProfile] = useState<TenantProfile | null>(initialProfile);
  const [organization, setOrganization] = useState<Organization | null>(
    initialOrganization,
  );
  const [simulatedRole, setSimulatedRole] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    setOrganization(initialOrganization);
  }, [initialOrganization]);

  useEffect(() => {
    const root = document.documentElement;
    const customColor = organization?.primary_color;
    if (isValidHexColor(customColor)) {
      root.style.setProperty("--primary", customColor);
      root.style.setProperty("--accent", customColor);
      root.style.setProperty("--ring", customColor);
      root.style.setProperty("--color-celeste-kore", customColor);
    } else {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--accent");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--color-celeste-kore");
    }
  }, [organization?.primary_color]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
      } else {
        setUser(null);
        setProfile(null);
        setOrganization(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  const metadata = user?.user_metadata || {};
  const realRole = (profile?.rol || metadata.rol || user?.role || "user").toLowerCase();
  const isSuperAdmin = Boolean(profile?.is_super_admin || realRole === "super");
  const isOrgAdmin = Boolean(isSuperAdmin || realRole === "admin");
  const effectiveRole = (simulatedRole || realRole).toLowerCase();

  return (
    <UserContext.Provider
      value={{
        user,
        profile,
        organization,
        organizationId: profile?.organization_id ?? organization?.id ?? null,
        isSuperAdmin,
        isOrgAdmin,
        simulatedRole,
        setSimulatedRole,
        effectiveRole,
        realRole,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export const useUser = () => {
  const ctx = useContext(UserContext);
  return ctx.user;
};

export const useUserContext = () => {
  return useContext(UserContext);
};
