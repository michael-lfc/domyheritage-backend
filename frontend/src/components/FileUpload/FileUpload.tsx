import { Upload } from "lucide-react";
import { useState } from "react";


import Icon from "../Icon";
import type { FileUploadProps } from "./FileUpload.types";


export default function FileUpload({
  id,
  label,
  helperText,
  error,
  accept,
  multiple = false,
  className = "",
  onChange,
  ...props
}: FileUploadProps) {
  const [fileNames, setFileNames] = useState<string[]>([]);


  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = event.target.files;


    if (files) {
      setFileNames(Array.from(files).map((file) => file.name));
    }


    onChange?.(event);
  };


  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-2 block text-sm font-medium text-gray-700"
        >
          {label}
        </label>
      )}


      <label
        htmlFor={id}
        className={`
          flex
          cursor-pointer
          flex-col
          items-center
          justify-center
          rounded-lg
          border-2
          border-dashed
          border-gray-300
          p-6
          transition
          hover:border-blue-600
          ${className}
        `}
      >
        <Icon icon={Upload} size="xl" color="secondary" />


        <span className="mt-3 text-sm text-gray-600">
          Click to upload or drag files here
        </span>


        <input
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={handleChange}
          {...props}
        />
      </label>


      {fileNames.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-gray-700">
          {fileNames.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}


      {error ? (
        <p className="mt-2 text-sm text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-2 text-sm text-gray-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
