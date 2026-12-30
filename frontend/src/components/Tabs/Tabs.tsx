import { useState } from "react";

import type { TabsProps } from "./Tabs.types";

export default function Tabs({
  items,
  activeTab,
  onTabChange,
  className = "",
  ...props
}: TabsProps) {
  const [internalTab, setInternalTab] = useState(0);

  const currentTab =
    activeTab !== undefined
      ? activeTab
      : internalTab;

  const changeTab = (index: number) => {
    if (activeTab === undefined) {
      setInternalTab(index);
    }

    onTabChange?.(index);
  };

  return (
    <div
      className={className}
      {...props}
    >
      <div className="flex border-b">
        {items.map((item, index) => (
          <button
            key={item.label}
            type="button"
            onClick={() => changeTab(index)}
            className={`
              px-5
              py-3
              transition-colors
              ${
                currentTab === index
                  ? "border-b-2 border-blue-600 font-semibold text-blue-600"
                  : "text-gray-500 hover:text-gray-800"
              }
            `}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="py-6">
        {items[currentTab]?.content}
      </div>
    </div>
  );
}
