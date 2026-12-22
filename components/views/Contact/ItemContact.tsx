import React, { FC } from "react";
import { FiMail } from "react-icons/fi";

interface IItemContactProps {
  label: string;
  title: string;
  icon: FC<{ className: string }>;
  href: string;
  note?: string;
}

const ItemContact = ({
  title = "Email Address",
  href,
  label,
  icon,
  note
}: IItemContactProps) => {
  return (
    <div className="col-span-6 sm:col-span-3 lg:col-span-2 p-2 sm:p-8  flex gap-3 sm:gap-4 ">
      <div className="p-3 sm:p-5 border text-2xl rounded-2xl">
        {React.createElement(icon)}
      </div>
      <div className="flex flex-col min-w-0">
        <h3 className="text-xl font-light">{label}</h3>

        <a href={href} target="_blank" rel="noreferrer">
          {/* Email addresses are long: on phones they scale with the screen width so they fit. */}
          <h3
            className={`font-light [overflow-wrap:anywhere] ${
              title.includes("@") ? "text-[clamp(0.7rem,calc((100vw-142px)/15.5),0.9375rem)] sm:text-2xl" : "text-2xl"
            }`}
          >
            {title}
          </h3>
        </a>
        {note && <p className="text-sm text-gray-500 mt-1 max-w-xs">{note}</p>}
      </div>
    </div>
  );
};

export default ItemContact;
