import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  ChevronRight,
  Search,
  UserRoundCog,
} from "lucide-react";

type RoleOption = {
  id: string;
  storageRole: string;
  title: string;
  description: string;
  icon: typeof Search;
  route: string;
};

const roleOptions: RoleOption[] = [
  {
    id: "buyer",
    storageRole: "user",
    title: "I'm Looking to Buy",
    description: "Find premium properties",
    icon: Search,
    route: "/dashboard",
  },
  {
    id: "agent",
    storageRole: "agent",
    title: "I'm an Agent",
    description: "Manage listings & clients",
    icon: UserRoundCog,
    route: "/agent-collaboration-portal",
  },
  {
    id: "owner",
    storageRole: "landlord",
    title: "I'm a Property Owner",
    description: "List & develop properties",
    icon: Building2,
    route: "/landlord",
  },
];

export default function SelectRoleTwo() {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] =
    useState<string | null>(null);

  useEffect(() => {
    const accessToken =
      localStorage.getItem("access_token");

    if (!accessToken) {
      navigate("/login", {
        replace: true,
      });
    }
  }, [navigate]);

  const handleRoleSelect = (
    role: RoleOption,
  ) => {
    setSelectedRole(role.id);

    localStorage.setItem(
      "domyheritage_active_role",
      role.storageRole,
    );

    localStorage.setItem(
      "domyheritage_role",
      role.storageRole,
    );

    localStorage.setItem(
      "domyheritage_selected_role",
      role.id,
    );

    window.dispatchEvent(
      new CustomEvent(
        "domyheritage:role-changed",
        {
          detail: {
            role: role.storageRole,
          },
        },
      ),
    );

    navigate(role.route, {
      replace: true,
    });
  };

  const accessToken =
    localStorage.getItem("access_token");

  if (!accessToken) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1100px] items-center justify-center">
        <div className="w-full">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <Link
              to="/"
              className="mb-6 inline-flex items-center gap-2"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
                <Building2 size={20} />
              </div>

              <span className="text-xl font-bold tracking-tight text-[#00366c]">
                DomyHeritage
              </span>
            </Link>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
              How will you use DomyHeritage?
            </h1>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
              Select the experience you want to use.
              Your account permissions remain controlled
              by your authenticated backend profile.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {roleOptions.map((role) => {
              const Icon = role.icon;
              const isSelected =
                selectedRole === role.id;

              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleRoleSelect(role)}
                  className={`group relative flex min-h-[250px] flex-col rounded-3xl border bg-white p-6 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg ${
                    isSelected
                      ? "border-[#00366c] ring-2 ring-[#00366c]/10"
                      : "border-slate-200 hover:border-[#0b4d91]"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl transition ${
                        isSelected
                          ? "bg-[#00366c] text-white"
                          : "bg-blue-50 text-[#00366c] group-hover:bg-[#00366c] group-hover:text-white"
                      }`}
                    >
                      <Icon size={25} />
                    </div>

                    <ChevronRight
                      size={21}
                      className={`mt-1 text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#00366c] ${
                        isSelected
                          ? "translate-x-1 text-[#00366c]"
                          : ""
                      }`}
                    />
                  </div>

                  <div className="mt-8">
                    <h2 className="text-xl font-bold text-slate-900">
                      {role.title}
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {role.description}
                    </p>
                  </div>

                  <div className="mt-auto pt-7">
                    <span
                      className={`inline-flex items-center gap-2 text-sm font-semibold ${
                        isSelected
                          ? "text-[#00366c]"
                          : "text-[#0b4d91]"
                      }`}
                    >
                      Continue
                      <ChevronRight size={16} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-blue-100 bg-blue-50 px-5 py-4">
            <div className="flex gap-3">
              <div className="mt-0.5 shrink-0 text-[#00366c]">
                <Search size={18} />
              </div>

              <div>
                <p className="text-sm font-semibold text-[#00366c]">
                  Your account permissions stay protected
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-600">
                  This selection changes your preferred
                  frontend experience. Protected dashboard
                  requests use your authenticated backend
                  profile rather than trusting browser
                  storage.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 text-center">
            <Link
              to="/dashboard"
              className="text-sm font-medium text-slate-500 transition hover:text-[#00366c]"
            >
              Skip for now
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
