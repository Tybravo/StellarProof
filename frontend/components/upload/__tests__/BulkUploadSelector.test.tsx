import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import BulkUploadSelector, { detectMediaKind } from "../BulkUploadSelector";

describe("BulkUploadSelector", () => {
  it("detects image and video media kinds and rejects unsupported types", () => {
    expect(detectMediaKind(new File(["a"], "photo.png", { type: "image/png" }))).toBe("image");
    expect(detectMediaKind(new File(["a"], "clip.mp4", { type: "video/mp4" }))).toBe("video");
    expect(detectMediaKind(new File(["a"], "doc.pdf", { type: "application/pdf" }))).toBeNull();
  });

  it("queues multiple valid images and videos and uploads them", async () => {
    const onUploadFile = jest.fn(async (file, { onProgress }) => {
      onProgress(50);
      onProgress(100);
      return { success: true, cid: `cid-${file.name}` };
    });

    render(<BulkUploadSelector onUploadFile={onUploadFile} />);

    const input = screen.getByLabelText("Select multiple images or videos");
    const img = new File(["img-bytes"], "photo.png", { type: "image/png" });
    const vid = new File(["vid-bytes"], "clip.mp4", { type: "video/mp4" });

    fireEvent.change(input, { target: { files: [img, vid] } });

    await waitFor(() => {
      expect(screen.getByText("photo.png")).toBeInTheDocument();
      expect(screen.getByText("clip.mp4")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /upload 2 files/i }));

    await waitFor(() => {
      expect(onUploadFile).toHaveBeenCalledTimes(2);
      expect(screen.getByText("CID: cid-photo.png")).toBeInTheDocument();
      expect(screen.getByText("CID: cid-clip.mp4")).toBeInTheDocument();
    });
  });

  it("rejects oversized files and duplicate files with clear validation messages", async () => {
    render(<BulkUploadSelector maxFileSizeBytes={10} />);

    const input = screen.getByLabelText("Select multiple images or videos");
    const valid = new File(["12345"], "ok.png", { type: "image/png", lastModified: 100 });
    const oversized = new File(["123456789012345"], "huge.png", {
      type: "image/png",
      lastModified: 101,
    });

    fireEvent.change(input, { target: { files: [valid, oversized] } });

    await waitFor(() => {
      expect(screen.getByText("ok.png")).toBeInTheDocument();
      expect(screen.getByTestId("bulk-upload-rejections")).toHaveTextContent(
        "File exceeds maximum size",
      );
    });

    // Dropping the same valid file again triggers duplicate validation
    fireEvent.change(input, { target: { files: [valid] } });
    await waitFor(() => {
      expect(screen.getByTestId("bulk-upload-rejections")).toHaveTextContent(
        "Duplicate file already in queue",
      );
    });
  });
});
