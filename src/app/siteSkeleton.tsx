import type { ReactNode } from "react";

// The fixed pieces every page shares; the poster site fills #main, the nav and the footer on load.
export default function SiteSkeleton({ header, children }: { header: ReactNode; children?: ReactNode }) {
    return (
        <>
            <a className="skip-link" href="#main">Skip to content</a>
            <canvas id="bg" aria-hidden="true" />
            {header}
            <main id="main" />
            {children}
        </>
    );
}
