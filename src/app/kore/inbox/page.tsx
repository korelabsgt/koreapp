import { Suspense } from "react";
import { InboxClient } from "@/components/(Kore)/notifications/InboxClient";

export default function InboxPage() {
  return (
    <Suspense>
      <InboxClient />
    </Suspense>
  );
}
