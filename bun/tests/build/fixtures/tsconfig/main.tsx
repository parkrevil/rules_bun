import { util } from "@lib/util";

function h(tag: string, props: Record<string, unknown> | null, ...children: unknown[]) {
  return { tag, props, children };
}

console.log(JSON.stringify(<div title={util}>tsconfig</div>));
