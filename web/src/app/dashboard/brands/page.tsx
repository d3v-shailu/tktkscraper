import { redirect } from "next/navigation";

/** /dashboard/brands has no page of its own; brand management lives in
 *  profiles. Keep old links working instead of a 404. */
export default function BrandsRedirect() {
  redirect("/dashboard/profiles");
}
