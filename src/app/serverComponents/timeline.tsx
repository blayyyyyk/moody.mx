import "reactflow/dist/style.css";
import { Program } from "../../lib/types";
import TimelineClient from "../clientComponents/timelineEvent";
import Heading from "../clientComponents/heading";
import { getSheetFields, getSheetsData, reshapeSheet } from "@/lib/sheets";

export { getSheetFields, getSheetsData, reshapeSheet };

const programColumnName = "Program Name";

export default async function Timeline() {
    const [courseFields, courseRows, programFields, programRows] = await Promise.all([
        getSheetFields("Courses"), getSheetsData("Courses", "A2:G"),
        getSheetFields("Programs"), getSheetsData("Programs", "A2:F"),
    ]);
    const courses = reshapeSheet(courseRows, courseFields);
    const programData = reshapeSheet(programRows, programFields);

    // Coallesce and filter
    const programs = programData.map((entry: any) => ({
        Events: courses.filter(
            (event: any) =>
                event[programColumnName] == entry[programColumnName],
        ),
        ...entry,
    }));

    return (
        <>
            <div className="px-3 w-full h-auto">
                <Heading className="border-primary border-1 p-3 text-wrap">
                    Timeline
                </Heading>
            </div>
            {programs.length > 0 ? <TimelineClient programs={programs} /> : <p className="m-3 border border-primary p-3 text-sm text-muted-foreground">No timeline entries available.</p>}
        </>
    );
}
