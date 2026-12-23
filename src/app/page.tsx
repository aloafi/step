import Home from "@/components/Home";
import { getCatalog } from "@/lib/server";
export const revalidate = 3600;
export const metadata = { alternates: { canonical: "/" } };
export default async function Page() { return <Home catalog={await getCatalog()} />; }
