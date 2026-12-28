"use client";

import Link from "next/link";
import { useState, useMemo, Fragment } from "react";
import { useUsers } from "./lib/hooks";
import { useUser } from "@/components/(base)/providers/UserProvider";
import { ArrowLeft, Loader2, UserX, Plus, Search } from "lucide-react";
import VerPerfil from "@/components/(base)/(users)/profile/VerPerfil";
import SignUp from "@/components/(base)/(auth)/signup/SignUp";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCardShellClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
  koreTableOutlineButtonClass,
  koreTableSearchInputClass,
  koreTableToolbarGridClass,
  koreTableToolbarSectionClass,
  KoreTableFillerRows,
  KoreTablePaginationFooter,
} from "@/components/ui/kore-table";
import type { SigetTablaPageSizeValue } from "@/components/ui/siget-tabla-page-size-select";
import { cn } from "@/lib/utils";

export function VerUsuarios() {
  const user = useUser();
  const userRole = user?.user_metadata?.rol || "user";

  const { data: users, isLoading, isError, refetch } = useUsers(userRole);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<SigetTablaPageSizeValue>(15);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSignUpOpen, setIsSignUpOpen] = useState(false);

  const handleUserClick = (id: string) => {
    setSelectedUserId(id);
    setIsProfileOpen(true);
  };

  const handleCloseSignUp = () => {
    setIsSignUpOpen(false);
    refetch();
  };

  const roleLabels: Record<string, string> = {
    user: "Usuario (Estándar)",
    proyectos: "Desarrollador",
    admin: "Administrador",
    super: "Super Admin",
  };

  const availableRoles = useMemo(() => {
    if (!users) return [];
    return Array.from(new Set(users.map((u) => u.rol))).filter(Boolean);
  }, [users]);

  const filteredUsers = useMemo(() => {
    if (!users) return [];

    return users
      .filter((u) => {
        const matchesSearch = (u.nombre || "")
          .toLowerCase()
          .includes(searchQuery.toLowerCase());
        const matchesRole = roleFilter === "all" || u.rol === roleFilter;
        return matchesSearch && matchesRole;
      })
      .sort((a, b) => {
        const nameA = a.nombre || "";
        const nameB = b.nombre || "";
        return sortOrder === "asc"
          ? nameA.localeCompare(nameB, "es", { sensitivity: "base" })
          : nameB.localeCompare(nameA, "es", { sensitivity: "base" });
      });
  }, [users, searchQuery, sortOrder, roleFilter]);

  const totalUsers = filteredUsers.length;
  const isAll = pageSize === "all";
  const totalPages = isAll ? 1 : Math.max(1, Math.ceil(totalUsers / pageSize));
  const pageSafe = isAll ? 1 : Math.min(currentPage, totalPages);
  const rowOffset = isAll ? 0 : (pageSafe - 1) * pageSize;

  const paginatedUsers = useMemo(() => {
    if (isAll) return filteredUsers;
    return filteredUsers.slice(rowOffset, rowOffset + pageSize);
  }, [filteredUsers, isAll, rowOffset, pageSize]);

  if (isLoading) {
    return (
      <div className="flex h-40 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-40 w-full flex-col items-center justify-center gap-2 text-destructive">
        <UserX className="h-8 w-8" />
        <p>Error al cargar usuarios</p>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-0 pt-2 pb-10 sm:gap-4 md:px-6 md:pt-6">
        <header className="flex flex-col gap-1 px-2 md:px-1">
          <Link
            href="/kore/admin"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </Link>
          <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
            Gestión de <span className="text-primary">Usuarios</span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Rol Actual:{" "}
            <span className="text-[10px] font-bold uppercase underline">
              {roleLabels[userRole] || userRole}
            </span>
          </p>
        </header>

        <div className={cn("flex w-full min-w-0 flex-col", koreTableCardShellClass)}>
          <div className={koreTableAccentBarClass} aria-hidden />
          <div className="flex min-h-0 flex-1 flex-col">
            <div className={koreTableToolbarSectionClass}>
              <div className={koreTableToolbarGridClass}>
                <div className="flex min-w-0 w-full flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative min-w-0 w-full flex-1">
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      type="search"
                      placeholder="Buscar por nombre..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      className={koreTableSearchInputClass}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={sortOrder}
                      onChange={(e) =>
                        setSortOrder(e.target.value as "asc" | "desc")
                      }
                      aria-label="Ordenar usuarios"
                      className="h-11 rounded-xl border border-border bg-white px-3 text-xs font-bold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
                    >
                      <option value="asc">Orden: A-Z</option>
                      <option value="desc">Orden: Z-A</option>
                    </select>
                    <select
                      value={roleFilter}
                      onChange={(e) => {
                        setRoleFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Filtrar por rol"
                      className="h-11 rounded-xl border border-border bg-white px-3 text-xs font-bold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
                    >
                      <option value="all">Rol: Todos</option>
                      {availableRoles.map((role) => (
                        <option key={role} value={role}>
                          {roleLabels[role] || role}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(userRole === "admin" || userRole === "super") && (
                  <div className="flex w-full shrink-0 items-center justify-end lg:w-auto">
                    <button
                      type="button"
                      onClick={() => setIsSignUpOpen(true)}
                      className={koreTableOutlineButtonClass}
                    >
                      <Plus className="size-4 shrink-0" aria-hidden />
                      Añadir
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="w-full min-w-0 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className={koreTableHeadRowClass}>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      No.
                    </th>
                    <th
                      className={cn(
                        "px-4 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Nombre
                    </th>
                    <th className="w-0 whitespace-nowrap px-4 py-3.5 text-center">Rol</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-4 py-14 text-center text-sm font-semibold text-muted-foreground"
                      >
                        {searchQuery
                          ? "Sin coincidencias con la búsqueda."
                          : "No hay usuarios disponibles con estos filtros."}
                      </td>
                    </tr>
                  ) : (
                    <>
                      {paginatedUsers.map((userItem, index) => {
                        const firstLetter = (userItem.nombre || "#")
                          .charAt(0)
                          .toUpperCase();
                        const prevFirstLetter =
                          index > 0
                            ? (paginatedUsers[index - 1].nombre || "#")
                                .charAt(0)
                                .toUpperCase()
                            : null;
                        const showSeparator = firstLetter !== prevFirstLetter;

                        return (
                          <Fragment key={userItem.id}>
                            {showSeparator && (
                              <tr className="border-b border-border bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-800/50">
                                <td
                                  colSpan={3}
                                  className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                                >
                                  {firstLetter}
                                </td>
                              </tr>
                            )}
                            <tr
                              onClick={() => handleUserClick(userItem.id)}
                              className={cn(koreTableBodyRowClass, "group cursor-pointer")}
                            >
                              <td
                                className={cn(
                                  "w-0 whitespace-nowrap px-3 py-3.5 text-center font-medium tabular-nums text-muted-foreground",
                                  koreTableCellDividerClass,
                                )}
                              >
                                {rowOffset + index + 1}
                              </td>
                              <td
                                className={cn(
                                  "px-4 py-3.5 font-semibold text-foreground transition-colors group-hover:text-primary",
                                  koreTableCellDividerClass,
                                )}
                              >
                                {userItem.nombre || "Sin Nombre"}
                              </td>
                              <td className="w-0 whitespace-nowrap px-4 py-3.5 text-center">
                                <span className="inline-flex rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                                  {userItem.rol
                                    ? roleLabels[userItem.rol] || userItem.rol
                                    : "Sin Rol"}
                                </span>
                              </td>
                            </tr>
                          </Fragment>
                        );
                      })}
                      <KoreTableFillerRows
                        pageSize={pageSize}
                        renderedCount={paginatedUsers.length}
                        colCount={3}
                        rowClassName="h-[49px]"
                      />
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {filteredUsers.length > 0 && (
              <KoreTablePaginationFooter
                pageSize={pageSize}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setCurrentPage(1);
                }}
                page={pageSafe}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            )}
          </div>
        </div>
      </div>

      <VerPerfil
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        userId={selectedUserId}
      />

      <SignUp isOpen={isSignUpOpen} onClose={handleCloseSignUp} />
    </>
  );
}
