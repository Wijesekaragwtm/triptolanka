import { redirect } from "next/navigation";
import { assertPageAccess } from "@/lib/auth/server-session";
import {
  getTravelerBookings,
  DatabaseUnavailableError,
  type BookingFilterTab,
} from "@/lib/bookings/server-booking-service";
import { AccountPortalView } from "./AccountPortalView";

export default async function AccountPage({
  searchParams,
}: {
  searchParams?: Promise<{
    tab?: string;
    search?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const session = await assertPageAccess(["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"], {
    returnUrl: "/account",
  });

  const resolvedParams = searchParams ? await searchParams : {};
  const filter = (resolvedParams.tab as BookingFilterTab) || "all";
  const search = resolvedParams.search || "";
  const sort = (resolvedParams.sort as "date_asc" | "date_desc" | "created_desc") || "date_desc";
  const page = parseInt(resolvedParams.page || "1", 10) || 1;

  let result;
  try {
    result = await getTravelerBookings(session, {
      filter,
      search,
      sort,
      page,
      limit: 10,
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseUnavailableError) {
      redirect("/unavailable");
    }
    throw err;
  }

  return (
    <AccountPortalView
      session={{
        userId: session.userId,
        email: session.email,
        name: session.name,
        role: session.role,
      }}
      bookingData={result}
      activeFilter={filter}
      activeSearch={search}
      activeSort={sort}
      activePage={page}
    />
  );
}
