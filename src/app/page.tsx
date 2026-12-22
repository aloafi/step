import Home from "@/components/Home";
import { getCatalog } from "@/lib/server";
export const revalidate = 300;
export default async function Page() { return <Home catalog={await getCatalog()} />; }
