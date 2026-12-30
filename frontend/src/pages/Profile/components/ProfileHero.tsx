import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Mail,
  Phone,
} from "lucide-react";

import api from "../../../services/api";
import type { UserProfile } from "../types";

type ProfileHeroProps = {
  user: UserProfile | null;
};

function extractUser(response: any): UserProfile {
  return (
    response?.data?.data?.data ??
    response?.data?.data ??
    response?.data ??
    {}
  );
}

export default function ProfileHero({
  user,
}: ProfileHeroProps) {
  const [avatar, setAvatar] = useState(
    user?.avatar ||
      user?.profile_image ||
      user?.profile_picture ||
      ""
  );

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  /*
   * Keep the displayed avatar synchronized when the
   * parent fetches/updates the user.
   */
  useEffect(() => {
    const nextAvatar =
      user?.avatar ||
      user?.profile_image ||
      user?.profile_picture ||
      "";

    setAvatar(nextAvatar);
  }, [
    user?.avatar,
    user?.profile_image,
    user?.profile_picture,
  ]);

  const fullName = useMemo(() => {
    const name = [
      user?.first_name,
      user?.last_name,
    ]
      .filter(Boolean)
      .join(" ");

    return name || "DomyHeritage User";
  }, [user]);

  const initials = useMemo(() => {
    const first =
      user?.first_name?.charAt(0) || "";

    const last =
      user?.last_name?.charAt(0) || "";

    return (
      `${first}${last}`.toUpperCase() ||
      "DH"
    );
  }, [user]);

  const handleAvatarChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    /*
     * Backend:
     * POST /api/v1/user/update-avatar
     *
     * multipart/form-data
     * field: file
     * maximum size: 2MB
     */

    if (!file.type.startsWith("image/")) {
      setUploadError(
        "Please select a valid image file."
      );

      event.target.value = "";

      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setUploadError(
        "Image must be smaller than 2MB."
      );

      event.target.value = "";

      return;
    }

    try {
      setUploading(true);
      setUploadError("");

      const formData = new FormData();

      /*
       * IMPORTANT:
       * The backend expects "file", not "avatar".
       */
      formData.append("file", file);

      const response = await api(
        "/user/update-avatar",
        {
          method: "POST",
          body: formData,
        }
      );

      const updatedUser =
        extractUser(response);

      const newAvatar =
        updatedUser?.avatar ||
        updatedUser?.profile_image ||
        updatedUser?.profile_picture ||
        "";

      if (newAvatar) {
        setAvatar(newAvatar);
      }

      /*
       * Keep the locally cached user synchronized.
       */
      if (
        updatedUser &&
        Object.keys(updatedUser).length > 0
      ) {
        const existingUser = JSON.parse(
          localStorage.getItem("user") || "{}"
        );

        const mergedUser = {
          ...existingUser,
          ...updatedUser,
        };

        localStorage.setItem(
          "user",
          JSON.stringify(mergedUser)
        );
      }
    } catch (error: any) {
      console.error(
        "Failed to update avatar:",
        error
      );

      setUploadError(
        error?.message ||
          "Unable to update your profile photo."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-outline-variant/50 bg-surface shadow-sm">
      <div className="relative">

        {/* Cover */}
        <div className="h-32 bg-primary md:h-40" />

        <div className="px-6 pb-6 md:px-8">
          <div className="-mt-16 flex flex-col gap-5 md:-mt-20 md:flex-row md:items-end">

            {/* Avatar */}
            <div className="relative shrink-0">
              <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-3xl border-4 border-surface bg-primary/10 shadow-md md:h-36 md:w-36">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={fullName}
                    className="h-full w-full object-cover"
                    onError={() => setAvatar("")}
                  />
                ) : (
                  <span className="text-3xl font-bold text-primary">
                    {initials}
                  </span>
                )}
              </div>

              <label
                htmlFor="profile-avatar"
                className={`absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-xl border-2 border-surface bg-primary text-white shadow-md transition-transform ${
                  uploading
                    ? "cursor-not-allowed opacity-70"
                    : "cursor-pointer hover:scale-105"
                }`}
                title={
                  uploading
                    ? "Uploading..."
                    : "Change profile photo"
                }
              >
                {uploading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <Camera size={18} />
                )}
              </label>

              <input
                id="profile-avatar"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleAvatarChange}
                disabled={uploading}
              />
            </div>

            {/* User Information */}
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold tracking-tight text-on-surface md:text-3xl">
                {fullName}
              </h1>

              <div className="mt-2 flex flex-col gap-2 text-sm text-on-surface-variant sm:flex-row sm:flex-wrap sm:gap-4">
                {user?.email && (
                  <span className="flex items-center gap-2">
                    <Mail size={15} />
                    <span className="truncate">
                      {user.email}
                    </span>
                  </span>
                )}

                {(user?.phone_number ||
                  user?.phone) && (
                  <span className="flex items-center gap-2">
                    <Phone size={15} />

                    {user.phone_number ||
                      user.phone}
                  </span>
                )}
              </div>

              {uploadError && (
                <p
                  role="alert"
                  className="mt-3 text-sm text-red-600"
                >
                  {uploadError}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
