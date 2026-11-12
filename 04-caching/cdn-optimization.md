---
title: Cdn Optimization
related:
  - caching/caching
  - caching/README
---

# Scaling & Optimizing CDNs for Media

<DifficultyBadge level="intermediate" />

A Content Delivery Network (CDN) is a geographically distributed group of servers designed to deliver static content (like HTML, CSS files) securely and extremely quickly.

However, handling heavy **Media** (High-Resolution Images and 4K Videos) introduces massive scaling challenges. Media files are huge, consume massive bandwidth, and need to be served in thousands of different device screen sizes.

Here is how modern System Designs scale and optimize media delivery.

---

## 1. How to Optimize Media on a CDN

If you upload a 10MB raw image from an iPhone to S3 and serve it directly through a CDN, your website will be incredibly slow for users on 3G connections. You must optimize it precisely at the "Edge" (the CDN servers geographically closest to the user).

### Key Strategies:

1. **On-the-Fly Image Resizing (Edge Computing)**: Instead of storing 10 different sizes of the same image in your backend database, you store one high-quality original in S3. When a mobile user requests the image, a tiny script running directly on the CDN's Edge Server intercepts the request, resizes the image specifically for their phone screen perfectly, caches the new tiny image, and returns it.
2. **Format Conversion**: Automatically converting old `.jpg` or `.png` images into highly optimized modern formats like `.webp` or `.avif` on-the-fly, if the user's specific web browser supports them.
3. **Adaptive Bitrate Streaming (Video)**: For video, the CDN streams the video in tiny 3-second chunks (using HLS or DASH protocols). If the user's internet speed drops, the CDN seamlessly drops the video quality to 480p to prevent buffering, and bumps it back to 1080p when their internet recovers.

<ClientOnly>
  <CDN />
</ClientOnly>

---

## 2. High-Level Architecture Diagram (Media CDN)

```mermaid
graph TD
    UserMobile["Mobile User (Requires Small Image)"]
    UserDesktop["Desktop User (Requires Large Image)"]

    subgraph "CDN Edge Network (Closest to User)"
        EdgeServer["Edge CDN Node"]
        Worker["Edge Compute Worker\n(Resizes Images on-the-fly)"]
        EdgeCache[("Edge Cache\n(Stores Resized Versions)")]
    end

    Origin[("Origin Server\nAmazon S3 (Stores 10MB Originals)")]

    UserMobile -->|GET /img.jpg?width=300| EdgeServer
    UserDesktop -->|GET /img.jpg?width=1080| EdgeServer

    EdgeServer -->|Cache Miss| Worker
    Worker -->|Fetches 10MB Original| Origin
    Origin -.->|Returns Original| Worker

    Worker -->|Compresses & Formats to WebP| EdgeCache
    EdgeCache -.->|Returns Optimized Image| EdgeServer
```

---

## 3. Architectural Code Example: Edge Image Optimization

In modern system design, you run code directly on the CDN using technologies like **AWS Lambda@Edge** or **Cloudflare Workers**.

Here is an easy-to-understand Cloudflare Worker (Node.js/V8) script. It intercepts a user's request for an image, checks the requested width, and dynamically optimizes it before sending it back.

```javascript
// This code runs on the CDN Edge Node (e.g., Cloudflare Worker), NOT your main backend server.

export default {
  async fetch(request) {
    const url = new URL(request.url);

    // 1. Extract the desired width from the URL query (e.g., ?width=300)
    // If they don't specify, default to a safe 800px
    const widthString = url.searchParams.get("width");
    const width = widthString ? parseInt(widthString, 10) : 800;

    // 2. Define the path to your Origin S3 bucket where the MASSIVE original image lives
    const imagePath = url.pathname; // e.g., /profile-pics/user123.jpg
    const originUrl = `https://my-s3-origin-bucket.com${imagePath}`;

    // 3. Check browser support. If the user is on modern Chrome/Firefox, send them WebP!
    const acceptHeader = request.headers.get("Accept") || "";
    const format = acceptHeader.includes("image/webp") ? "webp" : "jpeg";

    try {
      // 4. Request the optimized payload using CDN built-in image transformation APIs.
      // The CDN will grab the original from S3, shrink it, change the format, and permanently cache it!
      const response = await fetch(originUrl, {
        cf: {
          image: {
            width: width,
            format: format,
            quality: 80, // Compress to 80% to save massive bandwidth
          },
        },
      });

      // 5. Return the newly optimized, lightning-fast 20kb image to the user
      return response;
    } catch (error) {
      console.error("Failed to optimize image at the Edge", error);
      return new Response("Image load failed", { status: 500 });
    }
  },
};
```

---

## 4. Why This Approach is Standard for Billions of Users

1. **Massive Storage Savings**: You don't need a worker on your backend systematically generating "thumbnail", "medium", and "large" profile pictures when a user signs up. You just store one file. The CDN generates the other sizes mathematically on-the-fly _only_ if they are requested.
2. **Zero Backend Load**: Your core application API Servers never even see these image requests. The CDN handles 100% of the media formatting heavy lifting securely.
3. **Cheaper Bandwidth**: CDNs charge for data leaving their network. By structurally shrinking a 5MB image down to a 20KB `.webp` file right at the edge, your AWS and CDN bandwidth costs absolutely plummet.
