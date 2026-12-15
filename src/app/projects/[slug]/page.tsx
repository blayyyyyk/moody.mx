import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { POSTS, type PostSlug } from "@/site/routes";
import SiteBoot from "../../clientComponents/siteBoot";
import SiteSkeleton from "../../siteSkeleton";

const DESCRIPTIONS: Record<PostSlug, string> = {
    "mario-kart": "How little does a kart need to see? A research story about teaching an agent to race in Mario Kart DS from a handful of distance readings.",
    "snake-ml": "How few numbers can steer a snake? A research story about navigation from local cues in N dimensions, trained live in the browser.",
};

export function generateStaticParams() {
    return POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const post = POSTS.find((p) => p.slug === slug);
    return post ? { title: `${post.title} · moody.mx`, description: DESCRIPTIONS[post.slug] } : {};
}

export default async function ProjectStory({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const post = POSTS.find((p) => p.slug === slug);
    if (!post) notFound();
    return (
        <SiteSkeleton
            header={
                <header className="post-top" id="top">
                    <Link className="post-top__home" href="/">moody.mx</Link>
                </header>
            }
        >
            <SiteBoot page="post" slug={post.slug} />
        </SiteSkeleton>
    );
}
