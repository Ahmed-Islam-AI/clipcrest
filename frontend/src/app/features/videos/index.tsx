// All videos (APP-VID-01): a compact composer and every video from every creator, with their clips.
import { PageBody } from "@/app/shell/bits"
import { Composer } from "./Composer"
import { JobList } from "./JobList"

export default function Videos() {
  return (
    <PageBody>
      <Composer />
      <JobList />
    </PageBody>
  )
}
