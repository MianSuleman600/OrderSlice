"use client";
import { useState } from "react";
import Image from "next/image";

export default function Navbar() {
  const [notifications] = useState(3); // Example

  return (
    <header className="bg-background dark:bg-gray-900 shadow flex justify-between items-center px-6 py-3">
      {/* Dashboard Title */}
      <div className="text-lg font-semibold font-en dark:text-white">
        Pizza Shop Dashboard
      </div>

      {/* Right Section */}
      <div className="flex items-center space-x-4">
        {/* Notifications */}
        <button className="relative text-gray-700 dark:text-gray-200 hover:text-gray-900 dark:hover:text-white transition-colors">
          <span className="material-icons">notifications</span>
          {notifications > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs px-1 rounded-full">
              {notifications}
            </span>
          )}
        </button>

        {/* Profile */}
        <div className="flex items-center space-x-2 cursor-pointer">
          <Image
            src="/profile.png"
            alt="Profile"
            width={32}
            height={32}
            className="w-8 h-8 rounded-full"
          />
          <span className="hidden md:inline font-en dark:text-white">
            Manager
          </span>
        </div>
      </div>
    </header>
  );
}
