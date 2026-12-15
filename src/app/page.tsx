import { connection } from "next/server";
import { getSiteContent } from "@/lib/site-content";
import SiteBoot from "./clientComponents/siteBoot";
import SiteSkeleton from "./siteSkeleton";

export default async function Home() {
    // the photo feed and featured picks are per request, like before
    await connection();
    const content = await getSiteContent();
    return (
        <SiteSkeleton
            header={
                <header className="hero" id="top">
                    <h1 className="sr-only">Blake Moody</h1>
                    <div className="stage" id="stage" />
                </header>
            }
        >
            <SiteBoot page="home" content={content} />
        </SiteSkeleton>
    );
}
