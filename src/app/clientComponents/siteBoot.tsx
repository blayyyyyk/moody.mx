"use client";

import { useEffect } from "react";
import type { SiteContent } from "@/site/content";
import type { PostSlug } from "@/site/routes";

// The poster site is framework-free and builds itself into the skeleton the server rendered. It touches the
// window as it loads, so it is imported only in the browser, and only once (dev mode runs effects twice).
let booted = false;

export default function SiteBoot(props: { page: "home"; content: SiteContent } | { page: "post"; slug: PostSlug }) {
    useEffect(() => {
        if (booted) return;
        booted = true;
        if (props.page === "home") void import("@/site/main").then(({ bootHome }) => bootHome(props.content));
        else void import("@/site/post").then(({ bootPost }) => bootPost(props.slug));
    }, [props]);
    return null;
}
