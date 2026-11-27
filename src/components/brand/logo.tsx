import { Icon } from "@/components/ui/icon";

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-xl bg-lavender-200 text-lavender-800">
        <Icon name="wave" size={20} />
      </div>
      <span className="text-lg font-extrabold">
        Shadow<span className="text-lavender-600">ly</span>
      </span>
    </div>
  );
}
