import "server-only";
import { fetchDrivePhotos } from "./drive-photos";
import { getProjectsData } from "./github";
import { isGalleryPhoto } from "./photos";
import { getSheetFields, getSheetsData, reshapeSheet } from "./sheets";
import type { Photo as DrivePhoto } from "./types";
import type { Photo, Publication, SiteContent } from "../site/content";

// Gathers the home page's server data with the existing fetchers (Sheets, Drive and GitHub) and maps it to
// the shape the poster site's client code reads. Each source fails independently to an empty value.

function toPhoto(item: DrivePhoto): Photo {
    const m = item.imageMediaMetadata ?? ({} as DrivePhoto["imageMediaMetadata"]);
    return {
        id: item.id,
        title: item.title ?? null,
        description: item.description ?? null,
        fileExtension: item.fileExtension ?? null,
        fileSize: item.fileSize ?? null,
        original: item.webContentLink,
        meta: {
            width: m?.width ?? null, height: m?.height ?? null, rotation: m?.rotation ?? null,
            date: m?.date ?? null, cameraMake: m?.cameraMake ?? null, cameraModel: m?.cameraModel ?? null, lens: m?.lens ?? null,
            aperture: m?.aperture ?? null, exposureTime: m?.exposureTime ?? null, isoSpeed: m?.isoSpeed ?? null,
            focalLength: m?.focalLength ?? null, exposureMode: m?.exposureMode ?? null, whiteBalance: m?.whiteBalance ?? null,
            exposureBias: m?.exposureBias ?? null, meteringMode: m?.meteringMode ?? null, flashUsed: m?.flashUsed ?? null,
            maxApertureValue: m?.maxApertureValue ?? null, colorSpace: m?.colorSpace ?? null,
        },
    };
}

async function publications(): Promise<Publication[]> {
    const [fields, rows] = await Promise.all([getSheetFields("Publications"), getSheetsData("Publications", "A2:F")]);
    return reshapeSheet(rows, fields) as Publication[];
}

async function photos(): Promise<Photo[]> {
    const folderId = process.env.NEXT_PUBLIC_SHARED_FOLDER_ID;
    if (!folderId) return [];
    return (await fetchDrivePhotos(folderId)).filter(isGalleryPhoto).map(toPhoto);
}

export async function getSiteContent(): Promise<SiteContent> {
    const [pubs, pics, github] = await Promise.allSettled([publications(), photos(), getProjectsData()]);
    const data = github.status === "fulfilled" ? github.value : null;
    return {
        publications: pubs.status === "fulfilled" ? pubs.value : [],
        photos: pics.status === "fulfilled" ? pics.value : [],
        projects: data?.projects ?? [],
        activity: data?.activity ?? [],
        calendar: data?.calendar ?? null,
        syncedAt: new Date().toISOString(),
    };
}
