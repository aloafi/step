import Search from "@/components/Search";
import { getTop } from "@/lib/server";
export const metadata = { title: "البحث" };
export const revalidate = 3600;
export default async function Page() { return <Search top={await getTop()} />; }
