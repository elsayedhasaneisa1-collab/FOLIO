import { notFound, redirect } from "next/navigation";
import { loadPageForOwner } from "@/lib/page-data";
import { getSessionUser } from "@/lib/auth";
import { StudioEditor } from "@/components/studio/editor";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export default async function StudioPage({ params }: Params) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const data = await loadPageForOwner(id, user.id);
  if (!data) notFound();

  return (
    <StudioEditor
      pageId={data.page.id}
      initial={{
        design: data.design,
        title: data.page.title,
        tagline: data.page.tagline ?? "",
        templateSlug: data.page.templateSlug,
        visibility: data.page.visibility,
        slug: data.page.slug,
      }}
    />
  );
}
