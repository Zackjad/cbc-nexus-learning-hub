import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ClipboardList } from "lucide-react";

import { AppError, AppPage, AssignmentList, EmptyState, Panel } from "@/components/app/parts";
import { appHead } from "@/lib/app-head";
import { myAssignmentsQuery } from "@/lib/learning-queries";

export const Route = createFileRoute("/_authenticated/assignments/")({
  head: () => appHead("Assignments", "Assignments from all your CBC NEXUS classes."),
  loader: ({ context }) => context.queryClient.ensureQueryData(myAssignmentsQuery()),
  errorComponent: () => <AppError message="We could not load your assignments." />,
  notFoundComponent: () => <AppError message="We could not load your assignments." />,
  component: Page,
});

function Page() {
  const { data } = useSuspenseQuery(myAssignmentsQuery());
  return (
    <AppPage title="Assignments" intro="Work from all your classes, newest first.">
      <Panel>
        {data.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No assignments yet">
            Assignments are set inside a class and will show up here.
          </EmptyState>
        ) : (
          <AssignmentList items={data} />
        )}
      </Panel>
    </AppPage>
  );
}
