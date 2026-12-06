#include <stdint.h>

// Freestanding C++20 WebAssembly physics & spatial-grid kernel for particles.
// Zero libc / Emscripten runtime dependencies; operates directly on SoA buffers
// in linear memory shared with TypeScript via TypedArray views.

extern "C" unsigned char __heap_base;

namespace {

constexpr int32_t GRID_MAX_DIM = 64;
constexpr int32_t GRID_CELLS = GRID_MAX_DIM * GRID_MAX_DIM;
constexpr int32_t ALPHA_BUCKETS = 16;

constexpr uint8_t FLAG_SIZE_STATUS = 1 << 0;
constexpr uint8_t FLAG_OPACITY_STATUS = 1 << 1;

inline float maxf(float a, float b) { return a > b ? a : b; }
inline float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }
inline int32_t clampi(int32_t v, int32_t lo, int32_t hi) { return v < lo ? lo : (v > hi ? hi : v); }

// Fast xorshift32 PRNG for boundary wrap scatter without JS calls
uint32_t rng_state = 0x12345678u;
inline float rand01() {
  uint32_t x = rng_state;
  x ^= x << 13;
  x ^= x >> 17;
  x ^= x << 5;
  rng_state = x;
  return static_cast<float>(x & 0x00FFFFFFu) * (1.0f / 16777216.0f);
}

struct MemoryLayout {
  uint32_t max_particles;
  uint32_t max_links;
  // Particle SoA buffers (length = max_particles)
  float* x;
  float* y;
  float* vx;
  float* vy;
  float* vx_i;
  float* vy_i;
  float* radius;
  float* radius_bubble;
  float* vs;
  float* opacity;
  float* opacity_bubble;
  float* vo;
  uint8_t* flags;
  // Contiguous cell-sorted spatial grid buffers
  int32_t* cell_count;   // GRID_CELLS
  int32_t* cell_start;   // GRID_CELLS + 1
  int32_t* cell_cursor;  // GRID_CELLS
  uint16_t* pcell;       // max_particles
  int32_t* sidx;         // max_particles
  float* sx;             // max_particles
  float* sy;             // max_particles
  float* sr;             // max_particles
  // Link output buffers (alpha-bucketed linked lists)
  int32_t* bucket_head;   // ALPHA_BUCKETS
  int32_t* bucket_count;  // ALPHA_BUCKETS
  float* bucket_alpha;    // ALPHA_BUCKETS (sum -> average alpha)
  uint16_t* link_a;       // max_links
  uint16_t* link_b;       // max_links
  int32_t* link_next;     // max_links
  // Grab-line output buffers (length = max_particles)
  uint16_t* grab_idx;
  float* grab_alpha;
  // Step counters & parameters block
  float* params; // 44 floats
};

MemoryLayout mem{};
uint32_t link_count = 0;
uint32_t grab_count = 0;

// Parameter indices in mem.params
enum ParamIdx : int32_t {
  P_COUNT = 0,
  P_CANVAS_W = 1,
  P_CANVAS_H = 2,
  P_DT_SCALE = 3,
  P_MOVE_ENABLE = 4,
  P_MOVE_SPEED = 5,
  P_OUT_BOUNCE = 6,
  P_OPACITY_ANIM = 7,
  P_OPACITY_MAX = 8,
  P_OPACITY_MIN = 9,
  P_SIZE_ANIM = 10,
  P_SIZE_MAX = 11,
  P_SIZE_MIN = 12,
  P_LINK_ENABLE = 13,
  P_LINK_DIST = 14,
  P_LINK_OPACITY = 15,
  P_ATTRACT_ENABLE = 16,
  P_ATTRACT_RX = 17,
  P_ATTRACT_RY = 18,
  P_BOUNCE_ENABLE = 19,
  P_HOVER_GRAB = 20,
  P_HOVER_BUBBLE = 21,
  P_HOVER_REPULSE = 22,
  P_CLICK_BUBBLE = 23,
  P_CLICK_REPULSE = 24,
  P_MOUSE_STATUS = 25, // 0=none, 1=mousemove, 2=mouseleave
  P_MOUSE_X = 26,
  P_MOUSE_Y = 27,
  P_CLICK_X = 28,
  P_CLICK_Y = 29,
  P_BUBBLE_DIST = 30,
  P_BUBBLE_SIZE = 31,
  P_BUBBLE_OPACITY = 32,
  P_BUBBLE_DURATION = 33,
  P_BUBBLE_CLICKING = 34,
  P_BUBBLE_DUR_END = 35,
  P_BUBBLE_TIME = 36,
  P_REPULSE_DIST = 37,
  P_REPULSE_STATE = 38, // 0=idle, 1=clicking, 2=reset
  P_GRAB_DIST = 39,
  P_GRAB_OPACITY = 40,
  P_SIZE_BASE = 41,
  P_OPACITY_BASE = 42,
  P_MAX_RADIUS = 43,
  P_TOTAL = 44
};

inline uint32_t align4(uint32_t v) { return (v + 3u) & ~3u; }

template <typename T>
inline T* alloc_slice(uint32_t& cursor, uint32_t count) {
  cursor = align4(cursor);
  T* ptr = reinterpret_cast<T*>(static_cast<uintptr_t>(cursor));
  cursor += count * static_cast<uint32_t>(sizeof(T));
  return ptr;
}

inline void emit_link(
    int32_t ia,
    int32_t ib,
    float d2,
    float link_opacity,
    float inv_link_dist) {
  const float dist = __builtin_sqrtf(d2);
  const float norm = 1.0f - dist * inv_link_dist;
  const float alpha = link_opacity * norm;
  if (alpha <= 0.002f) return;

  const int32_t b = clampi(
      static_cast<int32_t>(norm * static_cast<float>(ALPHA_BUCKETS - 1) + 0.5f),
      0,
      ALPHA_BUCKETS - 1);
  const uint32_t idx = link_count++;
  mem.link_a[idx] = static_cast<uint16_t>(ia);
  mem.link_b[idx] = static_cast<uint16_t>(ib);
  mem.link_next[idx] = mem.bucket_head[b];
  mem.bucket_head[b] = static_cast<int32_t>(idx);
  mem.bucket_count[b] += 1;
  mem.bucket_alpha[b] += alpha;
}

inline void process_general_pair(
    int32_t ia,
    int32_t ib,
    float dx,
    float dy,
    float d2,
    float ri,
    float rb,
    bool link_enable,
    bool link_active,
    bool attract_enable,
    bool bounce_enable,
    uint32_t max_links,
    float link_check_sq,
    float eff_link_dist_sq,
    float link_dist_sq,
    float link_opacity,
    float inv_link_dist,
    float attract_scale_x,
    float attract_scale_y) {
  if ((link_enable || attract_enable) && d2 <= link_check_sq) {
    if (link_active && link_count < max_links && d2 <= eff_link_dist_sq) {
      emit_link(ia, ib, d2, link_opacity, inv_link_dist);
    }
    if (attract_enable && d2 <= link_dist_sq) {
      const float ax = dx * attract_scale_x;
      const float ay = dy * attract_scale_y;
      mem.vx[ia] -= ax;
      mem.vy[ia] -= ay;
      mem.vx[ib] += ax;
      mem.vy[ib] += ay;
    }
  }
  if (bounce_enable) {
    const float dp = ri + rb;
    if (d2 <= dp * dp) {
      mem.vx[ia] = -mem.vx[ia];
      mem.vy[ia] = -mem.vy[ia];
      mem.vx[ib] = -mem.vx[ib];
      mem.vy[ib] = -mem.vy[ib];
    }
  }
}

} // namespace

extern "C" {

void seed_rng(uint32_t s) {
  rng_state = s ? s : 0x9E3779B9u;
}

uint32_t init_buffers(uint32_t max_particles, uint32_t max_links) {
  if (max_particles == 0) max_particles = 1;
  if (max_links == 0) max_links = 1;

  uint32_t cursor = align4(static_cast<uint32_t>(reinterpret_cast<uintptr_t>(&__heap_base)));

  mem.max_particles = max_particles;
  mem.max_links = max_links;

  mem.x = alloc_slice<float>(cursor, max_particles);
  mem.y = alloc_slice<float>(cursor, max_particles);
  mem.vx = alloc_slice<float>(cursor, max_particles);
  mem.vy = alloc_slice<float>(cursor, max_particles);
  mem.vx_i = alloc_slice<float>(cursor, max_particles);
  mem.vy_i = alloc_slice<float>(cursor, max_particles);
  mem.radius = alloc_slice<float>(cursor, max_particles);
  mem.radius_bubble = alloc_slice<float>(cursor, max_particles);
  mem.vs = alloc_slice<float>(cursor, max_particles);
  mem.opacity = alloc_slice<float>(cursor, max_particles);
  mem.opacity_bubble = alloc_slice<float>(cursor, max_particles);
  mem.vo = alloc_slice<float>(cursor, max_particles);
  mem.flags = alloc_slice<uint8_t>(cursor, max_particles);

  mem.cell_count = alloc_slice<int32_t>(cursor, GRID_CELLS);
  mem.cell_start = alloc_slice<int32_t>(cursor, GRID_CELLS + 1);
  mem.cell_cursor = alloc_slice<int32_t>(cursor, GRID_CELLS);
  mem.pcell = alloc_slice<uint16_t>(cursor, max_particles);
  mem.sidx = alloc_slice<int32_t>(cursor, max_particles);
  mem.sx = alloc_slice<float>(cursor, max_particles);
  mem.sy = alloc_slice<float>(cursor, max_particles);
  mem.sr = alloc_slice<float>(cursor, max_particles);

  mem.bucket_head = alloc_slice<int32_t>(cursor, ALPHA_BUCKETS);
  mem.bucket_count = alloc_slice<int32_t>(cursor, ALPHA_BUCKETS);
  mem.bucket_alpha = alloc_slice<float>(cursor, ALPHA_BUCKETS);

  mem.link_a = alloc_slice<uint16_t>(cursor, max_links);
  mem.link_b = alloc_slice<uint16_t>(cursor, max_links);
  mem.link_next = alloc_slice<int32_t>(cursor, max_links);

  mem.grab_idx = alloc_slice<uint16_t>(cursor, max_particles);
  mem.grab_alpha = alloc_slice<float>(cursor, max_particles);

  mem.params = alloc_slice<float>(cursor, P_TOTAL);

  const uint32_t pages_needed = (cursor + 65535u) >> 16;
  const uint32_t current_pages = static_cast<uint32_t>(__builtin_wasm_memory_size(0));
  if (pages_needed > current_pages) {
    const int32_t prev = __builtin_wasm_memory_grow(0, static_cast<int32_t>(pages_needed - current_pages));
    if (prev < 0) return 0;
  }

  return cursor;
}

// Offset getters for TypeScript TypedArray views
uintptr_t ptr_x() { return reinterpret_cast<uintptr_t>(mem.x); }
uintptr_t ptr_y() { return reinterpret_cast<uintptr_t>(mem.y); }
uintptr_t ptr_vx() { return reinterpret_cast<uintptr_t>(mem.vx); }
uintptr_t ptr_vy() { return reinterpret_cast<uintptr_t>(mem.vy); }
uintptr_t ptr_vx_i() { return reinterpret_cast<uintptr_t>(mem.vx_i); }
uintptr_t ptr_vy_i() { return reinterpret_cast<uintptr_t>(mem.vy_i); }
uintptr_t ptr_radius() { return reinterpret_cast<uintptr_t>(mem.radius); }
uintptr_t ptr_radius_bubble() { return reinterpret_cast<uintptr_t>(mem.radius_bubble); }
uintptr_t ptr_vs() { return reinterpret_cast<uintptr_t>(mem.vs); }
uintptr_t ptr_opacity() { return reinterpret_cast<uintptr_t>(mem.opacity); }
uintptr_t ptr_opacity_bubble() { return reinterpret_cast<uintptr_t>(mem.opacity_bubble); }
uintptr_t ptr_vo() { return reinterpret_cast<uintptr_t>(mem.vo); }
uintptr_t ptr_flags() { return reinterpret_cast<uintptr_t>(mem.flags); }

uintptr_t ptr_bucket_head() { return reinterpret_cast<uintptr_t>(mem.bucket_head); }
uintptr_t ptr_bucket_count() { return reinterpret_cast<uintptr_t>(mem.bucket_count); }
uintptr_t ptr_bucket_alpha() { return reinterpret_cast<uintptr_t>(mem.bucket_alpha); }
uintptr_t ptr_link_a() { return reinterpret_cast<uintptr_t>(mem.link_a); }
uintptr_t ptr_link_b() { return reinterpret_cast<uintptr_t>(mem.link_b); }
uintptr_t ptr_link_next() { return reinterpret_cast<uintptr_t>(mem.link_next); }
uintptr_t ptr_grab_idx() { return reinterpret_cast<uintptr_t>(mem.grab_idx); }
uintptr_t ptr_grab_alpha() { return reinterpret_cast<uintptr_t>(mem.grab_alpha); }
uintptr_t ptr_params() { return reinterpret_cast<uintptr_t>(mem.params); }

uint32_t get_link_count() { return link_count; }
uint32_t get_grab_count() { return grab_count; }

void resolve_overlap(int32_t idx, float w, float h, int32_t has_pos, float px, float py) {
  float* __restrict x = mem.x;
  float* __restrict y = mem.y;
  const float* __restrict r = mem.radius;

  float cx = has_pos ? px : x[idx];
  float cy = has_pos ? py : y[idx];
  const float ri = r[idx];

  // Bounded attempts prevent infinite recursion on dense canvases
  for (int32_t attempt = 0; attempt < 24; ++attempt) {
    bool overlaps = false;
    for (int32_t j = 0; j < idx; ++j) {
      const float dx = cx - x[j];
      const float dy = cy - y[j];
      const float min_d = ri + r[j];
      if (dx * dx + dy * dy <= min_d * min_d) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) break;
    cx = rand01() * w;
    cy = rand01() * h;
  }

  x[idx] = cx;
  y[idx] = cy;
}

void step() {
  const float* __restrict p = mem.params;
  const int32_t count = static_cast<int32_t>(p[P_COUNT]);
  if (count <= 0) {
    link_count = 0;
    grab_count = 0;
    return;
  }

  const float w = p[P_CANVAS_W];
  const float h = p[P_CANVAS_H];
  const float dt = p[P_DT_SCALE];
  const bool move_enable = p[P_MOVE_ENABLE] > 0.5f;
  const float ms = p[P_MOVE_SPEED] * 0.5f * dt;
  const bool out_bounce = p[P_OUT_BOUNCE] > 0.5f;

  const bool opacity_anim = p[P_OPACITY_ANIM] > 0.5f;
  const float opacity_max = p[P_OPACITY_MAX];
  const float opacity_min = p[P_OPACITY_MIN];

  const bool size_anim = p[P_SIZE_ANIM] > 0.5f;
  const float size_max = p[P_SIZE_MAX];
  const float size_min = p[P_SIZE_MIN];

  const bool link_enable = p[P_LINK_ENABLE] > 0.5f;
  const float link_dist = p[P_LINK_DIST];
  const float link_dist_sq = link_dist * link_dist;
  const float link_opacity = p[P_LINK_OPACITY];
  const float inv_link_dist = link_dist > 0.0f ? (1.0f / link_dist) : 0.0f;
  const float inv_link_opacity = link_opacity > 0.0f ? (1.0f / link_opacity) : 0.0f;

  const bool attract_enable = p[P_ATTRACT_ENABLE] > 0.5f;
  const float inv_attract_rx = 1.0f / (maxf(p[P_ATTRACT_RX], 1e-4f) * 1000.0f);
  const float inv_attract_ry = 1.0f / (maxf(p[P_ATTRACT_RY], 1e-4f) * 1000.0f);
  const bool bounce_enable = p[P_BOUNCE_ENABLE] > 0.5f;

  const bool hover_grab = p[P_HOVER_GRAB] > 0.5f;
  const bool hover_bubble = p[P_HOVER_BUBBLE] > 0.5f;
  const bool hover_repulse = p[P_HOVER_REPULSE] > 0.5f;
  const bool click_bubble = p[P_CLICK_BUBBLE] > 0.5f;
  const bool click_repulse = p[P_CLICK_REPULSE] > 0.5f;

  const int32_t mouse_status = static_cast<int32_t>(p[P_MOUSE_STATUS]);
  const float mouse_x = p[P_MOUSE_X];
  const float mouse_y = p[P_MOUSE_Y];
  const float click_x = p[P_CLICK_X];
  const float click_y = p[P_CLICK_Y];

  const float bubble_dist = p[P_BUBBLE_DIST];
  const float bubble_dist_sq = bubble_dist * bubble_dist;
  const float bubble_size = p[P_BUBBLE_SIZE];
  const float bubble_opacity = p[P_BUBBLE_OPACITY];
  const float bubble_duration = maxf(p[P_BUBBLE_DURATION], 1e-4f);
  const bool bubble_clicking = p[P_BUBBLE_CLICKING] > 0.5f;
  const bool bubble_dur_end = p[P_BUBBLE_DUR_END] > 0.5f;
  const float bubble_time = p[P_BUBBLE_TIME];

  const float repulse_dist = maxf(p[P_REPULSE_DIST], 1e-4f);
  const float repulse_dist_sq = repulse_dist * repulse_dist;
  const int32_t repulse_state = static_cast<int32_t>(p[P_REPULSE_STATE]);

  const float grab_dist = p[P_GRAB_DIST];
  const float grab_dist_sq = grab_dist * grab_dist;
  const float grab_opacity = p[P_GRAB_OPACITY];
  const float inv_grab_dist = grab_dist > 0.0f ? (1.0f / grab_dist) : 0.0f;

  const float size_base = p[P_SIZE_BASE];
  const float opacity_base = p[P_OPACITY_BASE];
  const float max_radius = p[P_MAX_RADIUS];

  float* __restrict x = mem.x;
  float* __restrict y = mem.y;
  float* __restrict vx = mem.vx;
  float* __restrict vy = mem.vy;
  const float* __restrict vx_i = mem.vx_i;
  const float* __restrict vy_i = mem.vy_i;
  float* __restrict radius = mem.radius;
  float* __restrict radius_bubble = mem.radius_bubble;
  const float* __restrict vs = mem.vs;
  float* __restrict opacity = mem.opacity;
  float* __restrict opacity_bubble = mem.opacity_bubble;
  const float* __restrict vo = mem.vo;
  uint8_t* __restrict flags = mem.flags;

  link_count = 0;
  grab_count = 0;

  for (int32_t b = 0; b < ALPHA_BUCKETS; ++b) {
    mem.bucket_head[b] = -1;
    mem.bucket_count[b] = 0;
    mem.bucket_alpha[b] = 0.0f;
  }

  // 1a) Tight integration, animation, and boundary loop
  if (move_enable || opacity_anim || size_anim) {
    for (int32_t i = 0; i < count; ++i) {
      float px = x[i];
      float py = y[i];
      float pvx = vx[i];
      float pvy = vy[i];
      float pr = radius[i];
      float po = opacity[i];
      uint8_t pf = flags[i];

      if (move_enable) {
        px += pvx * ms;
        py += pvy * ms;
      }

      if (opacity_anim) {
        if (pf & FLAG_OPACITY_STATUS) {
          if (po >= opacity_max) pf &= static_cast<uint8_t>(~FLAG_OPACITY_STATUS);
          po += vo[i] * dt;
        } else {
          if (po <= opacity_min) pf |= FLAG_OPACITY_STATUS;
          po -= vo[i] * dt;
        }
        if (po < 0.0f) po = 0.0f;
        opacity[i] = po;
      }

      if (size_anim) {
        if (pf & FLAG_SIZE_STATUS) {
          if (pr >= size_max) pf &= static_cast<uint8_t>(~FLAG_SIZE_STATUS);
          pr += vs[i] * dt;
        } else {
          if (pr <= size_min) pf |= FLAG_SIZE_STATUS;
          pr -= vs[i] * dt;
        }
        if (pr < 0.0f) pr = 0.0f;
        radius[i] = pr;
      }

      if (opacity_anim || size_anim) {
        flags[i] = pf;
      }

      if (move_enable) {
        if (out_bounce) {
          if (px - pr > w) {
            px = pr;
            py = rand01() * h;
          } else if (px + pr < 0.0f) {
            px = w - pr;
            py = rand01() * h;
          }
          if (py - pr > h) {
            py = pr;
            px = rand01() * w;
          } else if (py + pr < 0.0f) {
            py = h - pr;
            px = rand01() * w;
          }

          if (px + pr > w) {
            px = w - pr;
            pvx = -pvx;
          } else if (px - pr < 0.0f) {
            px = pr;
            pvx = -pvx;
          }
          if (py + pr > h) {
            py = h - pr;
            pvy = -pvy;
          } else if (py - pr < 0.0f) {
            py = pr;
            pvy = -pvy;
          }
          vx[i] = pvx;
          vy[i] = pvy;
        } else {
          if (px - pr > w) {
            px = -pr;
            py = rand01() * h;
          } else if (px + pr < 0.0f) {
            px = w + pr;
            py = rand01() * h;
          }
          if (py - pr > h) {
            py = -pr;
            px = rand01() * w;
          } else if (py + pr < 0.0f) {
            py = h + pr;
            px = rand01() * w;
          }
        }
        x[i] = px;
        y[i] = py;
      }
    }
  }

  // 1b) Mouse interaction pass (skipped completely when no pointer/click mode is active)
  const bool mouse_hovering = mouse_status == 1;
  const bool need_mouse_pass =
      (mouse_hovering && (hover_grab || hover_bubble || hover_repulse)) ||
      (hover_bubble && mouse_status == 2) ||
      (click_bubble && bubble_clicking) ||
      (click_repulse && repulse_state != 0);

  if (need_mouse_pass) {
    const float click_repulse_r = repulse_dist * (1.0f / 6.0f);
    const float click_repulse_r3 = click_repulse_r * click_repulse_r * click_repulse_r;
    const float inv_bubble_dist = bubble_dist > 0.0f ? (1.0f / bubble_dist) : 0.0f;
    const float inv_bubble_dur = 1.0f / bubble_duration;
    const float inv_repulse_dist = 1.0f / repulse_dist;

    for (int32_t i = 0; i < count; ++i) {
      float px = x[i];
      float py = y[i];
      const float pr = radius[i];
      const float po = opacity[i];

      if (hover_grab && mouse_hovering) {
        const float dx = px - mouse_x;
        const float dy = py - mouse_y;
        const float d2 = dx * dx + dy * dy;
        if (d2 <= grab_dist_sq) {
          const float dist = __builtin_sqrtf(d2);
          const float alpha = grab_opacity - (dist * grab_opacity) * inv_grab_dist;
          if (alpha > 0.0f) {
            mem.grab_idx[grab_count] = static_cast<uint16_t>(i);
            mem.grab_alpha[grab_count] = alpha;
            ++grab_count;
          }
        }
      }

      if (hover_bubble) {
        if (mouse_hovering) {
          const float dx = px - mouse_x;
          const float dy = py - mouse_y;
          const float d2 = dx * dx + dy * dy;
          if (d2 <= bubble_dist_sq) {
            const float dist = __builtin_sqrtf(d2);
            const float ratio = 1.0f - dist * inv_bubble_dist;
            if (ratio >= 0.0f) {
              if (bubble_size != size_base) {
                if (bubble_size > size_base) {
                  const float s = pr + bubble_size * ratio;
                  radius_bubble[i] = s >= 0.0f ? s : -1.0f;
                } else {
                  const float dif = pr - bubble_size;
                  const float s = pr - dif * ratio;
                  radius_bubble[i] = s > 0.0f ? s : 0.0f;
                }
              }
              if (bubble_opacity != opacity_base) {
                if (bubble_opacity > opacity_base) {
                  const float o = bubble_opacity * ratio;
                  opacity_bubble[i] = (o > po && o <= bubble_opacity) ? o : -1.0f;
                } else {
                  const float o = po - (opacity_base - bubble_opacity) * ratio;
                  opacity_bubble[i] = (o < po && o >= bubble_opacity) ? o : -1.0f;
                }
              }
            }
          } else {
            radius_bubble[i] = -1.0f;
            opacity_bubble[i] = -1.0f;
          }
        } else if (mouse_status == 2) {
          radius_bubble[i] = -1.0f;
          opacity_bubble[i] = -1.0f;
        }
      } else if (click_bubble && bubble_clicking) {
        const float dx = px - click_x;
        const float dy = py - click_y;
        const float d2 = dx * dx + dy * dy;
        const float dist = __builtin_sqrtf(d2);

        if (bubble_size != size_base) {
          if (!bubble_dur_end) {
            if (dist <= bubble_dist) {
              const float cur = radius_bubble[i] >= 0.0f ? radius_bubble[i] : pr;
              if (cur != bubble_size) {
                radius_bubble[i] = maxf(0.0f, pr - (bubble_time * (pr - bubble_size) * inv_bubble_dur));
              }
            } else {
              radius_bubble[i] = -1.0f;
            }
          } else if (radius_bubble[i] >= 0.0f) {
            const float val_tmp = pr - (bubble_time * (pr - bubble_size) * inv_bubble_dur);
            const float dif = bubble_size - val_tmp;
            radius_bubble[i] = maxf(0.0f, bubble_size + dif);
          }
        }

        if (bubble_opacity != opacity_base) {
          if (!bubble_dur_end) {
            if (dist <= bubble_dist) {
              const float cur = opacity_bubble[i] >= 0.0f ? opacity_bubble[i] : po;
              if (cur != bubble_opacity) {
                opacity_bubble[i] = clampf(po - (bubble_time * (po - bubble_opacity) * inv_bubble_dur), 0.0f, 1.0f);
              }
            } else {
              opacity_bubble[i] = -1.0f;
            }
          } else if (opacity_bubble[i] >= 0.0f) {
            const float val_tmp = po - (bubble_time * (po - bubble_opacity) * inv_bubble_dur);
            const float dif = bubble_opacity - val_tmp;
            opacity_bubble[i] = clampf(bubble_opacity + dif, 0.0f, 1.0f);
          }
        }
      }

      if (hover_repulse && mouse_hovering) {
        const float dx = px - mouse_x;
        const float dy = py - mouse_y;
        const float d2 = dx * dx + dy * dy;
        if (d2 > 1e-4f && d2 <= repulse_dist_sq) {
          const float dist = __builtin_sqrtf(d2);
          const float inv_dist = 1.0f / dist;
          const float t = dist * inv_repulse_dist;
          const float factor = clampf((-t * t + 1.0f) * 100.0f, 0.0f, 50.0f) * dt;
          const float nx = px + (dx * inv_dist) * factor;
          const float ny = py + (dy * inv_dist) * factor;
          if (out_bounce) {
            if (nx - pr > 0.0f && nx + pr < w) px = nx;
            if (ny - pr > 0.0f && ny + pr < h) py = ny;
          } else {
            px = nx;
            py = ny;
          }
          x[i] = px;
          y[i] = py;
        }
      } else if (click_repulse) {
        if (repulse_state == 1) {
          const float dx = click_x - px;
          const float dy = click_y - py;
          const float d2 = dx * dx + dy * dy;
          if (d2 <= click_repulse_r3 && d2 > 1e-4f) {
            const float force = -click_repulse_r3 / d2;
            const float inv_d = 1.0f / __builtin_sqrtf(d2);
            float pvx = force * (dx * inv_d);
            float pvy = force * (dy * inv_d);
            if (out_bounce) {
              const float nx = px + pvx;
              const float ny = py + pvy;
              if (nx + pr > w || nx - pr < 0.0f) pvx = -pvx;
              if (ny + pr > h || ny - pr < 0.0f) pvy = -pvy;
            }
            vx[i] = pvx;
            vy[i] = pvy;
          }
        } else if (repulse_state == 2) {
          vx[i] = vx_i[i];
          vy[i] = vy_i[i];
        }
      }
    }
  }

  // 2) Contiguous Cell-Sorted Spatial Grid for O(N * k) pairwise link / attract / bounce
  const bool need_pairwise = (link_enable && link_dist > 0.0f) || attract_enable || bounce_enable;
  if (!need_pairwise || count < 2) return;

  float interact_dist = 0.0f;
  if (link_enable || attract_enable) interact_dist = maxf(interact_dist, link_dist);
  if (bounce_enable) interact_dist = maxf(interact_dist, max_radius * 2.0f);
  if (interact_dist <= 0.0f) return;

  const bool link_active = link_enable && link_dist > 0.0f && link_opacity > 0.002f;
  if (!link_active && !attract_enable && !bounce_enable) return;

  // Reject pairs below the 0.002 alpha threshold before sqrtf when only links are active
  float eff_link_dist_sq = link_dist_sq;
  if (link_active) {
    const float eff_ratio = 1.0f - 0.00195f * inv_link_opacity;
    const float eff_dist = link_dist * eff_ratio;
    eff_link_dist_sq = eff_dist > 0.0f ? (eff_dist * eff_dist) : 0.0f;
  }

  const float max_span = maxf(w, h);
  const float cell_size = maxf(interact_dist, maxf(16.0f, max_span / static_cast<float>(GRID_MAX_DIM)));
  const float inv_cell = 1.0f / cell_size;
  const int32_t cols = clampi(static_cast<int32_t>(w * inv_cell) + 1, 1, GRID_MAX_DIM);
  const int32_t rows = clampi(static_cast<int32_t>(h * inv_cell) + 1, 1, GRID_MAX_DIM);
  const int32_t total_cells = cols * rows;

  int32_t* __restrict cell_count = mem.cell_count;
  int32_t* __restrict cell_start = mem.cell_start;
  int32_t* __restrict cell_cursor = mem.cell_cursor;
  uint16_t* __restrict pcell = mem.pcell;
  int32_t* __restrict sidx = mem.sidx;
  float* __restrict sx = mem.sx;
  float* __restrict sy = mem.sy;
  float* __restrict sr = mem.sr;

  for (int32_t c = 0; c < total_cells; ++c) {
    cell_count[c] = 0;
  }

  for (int32_t i = 0; i < count; ++i) {
    const int32_t cx = clampi(static_cast<int32_t>(x[i] * inv_cell), 0, cols - 1);
    const int32_t cy = clampi(static_cast<int32_t>(y[i] * inv_cell), 0, rows - 1);
    const int32_t cell = cy * cols + cx;
    pcell[i] = static_cast<uint16_t>(cell);
    ++cell_count[cell];
  }

  int32_t running = 0;
  for (int32_t c = 0; c < total_cells; ++c) {
    cell_start[c] = running;
    cell_cursor[c] = running;
    running += cell_count[c];
  }
  cell_start[total_cells] = running;

  for (int32_t i = 0; i < count; ++i) {
    const int32_t pos = cell_cursor[pcell[i]]++;
    sidx[pos] = i;
    sx[pos] = x[i];
    sy[pos] = y[i];
    if (bounce_enable) sr[pos] = radius[i];
  }

  const uint32_t max_links = mem.max_links;
  const float interact_dist_sq = interact_dist * interact_dist;
  const float link_check_sq = attract_enable ? link_dist_sq : eff_link_dist_sq;
  const bool links_only = link_active && !attract_enable && !bounce_enable;

  // Specialized fast path when only linked lines are active (no attract, no bounce)
  if (links_only) {
    if (link_count >= max_links) return;
    const float check_sq = eff_link_dist_sq;

    for (int32_t cy = 0; cy < rows; ++cy) {
      const int32_t row_off = cy * cols;
      const bool has_next_row = cy + 1 < rows;

      for (int32_t cx = 0; cx < cols; ++cx) {
        const int32_t c = row_off + cx;
        const int32_t c_start = cell_start[c];
        const int32_t c_end = cell_start[c + 1];
        if (c_start == c_end) continue;

        // Same cell pairs (a < b)
        for (int32_t a = c_start; a < c_end - 1; ++a) {
          const int32_t ia = sidx[a];
          const float xi = sx[a];
          const float yi = sy[a];
          for (int32_t b = a + 1; b < c_end; ++b) {
            const float dx = xi - sx[b];
            const float dy = yi - sy[b];
            const float d2 = dx * dx + dy * dy;
            if (d2 <= check_sq) {
              emit_link(ia, sidx[b], d2, link_opacity, inv_link_dist);
              if (link_count >= max_links) return;
            }
          }
        }

        // 4 forward neighbor cells
        int32_t neighbors[4];
        int32_t n_count = 0;
        if (cx + 1 < cols) neighbors[n_count++] = c + 1;
        if (has_next_row) {
          if (cx > 0) neighbors[n_count++] = c + cols - 1;
          neighbors[n_count++] = c + cols;
          if (cx + 1 < cols) neighbors[n_count++] = c + cols + 1;
        }

        for (int32_t n = 0; n < n_count; ++n) {
          const int32_t c2 = neighbors[n];
          const int32_t b_start = cell_start[c2];
          const int32_t b_end = cell_start[c2 + 1];
          if (b_start == b_end) continue;

          for (int32_t a = c_start; a < c_end; ++a) {
            const int32_t ia = sidx[a];
            const float xi = sx[a];
            const float yi = sy[a];
            for (int32_t b = b_start; b < b_end; ++b) {
              const float dx = xi - sx[b];
              const float dy = yi - sy[b];
              const float d2 = dx * dx + dy * dy;
              if (d2 <= check_sq) {
                emit_link(ia, sidx[b], d2, link_opacity, inv_link_dist);
                if (link_count >= max_links) return;
              }
            }
          }
        }
      }
    }
    return;
  }

  // General pairwise path (attract / bounce / combined with links)
  const float attract_scale_x = inv_attract_rx * dt;
  const float attract_scale_y = inv_attract_ry * dt;

  for (int32_t cy = 0; cy < rows; ++cy) {
    const int32_t row_off = cy * cols;
    const bool has_next_row = cy + 1 < rows;

    for (int32_t cx = 0; cx < cols; ++cx) {
      const int32_t c = row_off + cx;
      const int32_t c_start = cell_start[c];
      const int32_t c_end = cell_start[c + 1];
      if (c_start == c_end) continue;

      int32_t neighbors[4];
      int32_t n_count = 0;
      if (cx + 1 < cols) neighbors[n_count++] = c + 1;
      if (has_next_row) {
        if (cx > 0) neighbors[n_count++] = c + cols - 1;
        neighbors[n_count++] = c + cols;
        if (cx + 1 < cols) neighbors[n_count++] = c + cols + 1;
      }

      for (int32_t a = c_start; a < c_end; ++a) {
        const int32_t ia = sidx[a];
        const float xi = sx[a];
        const float yi = sy[a];
        const float ri = bounce_enable ? sr[a] : 0.0f;

        // Same cell pairs (b > a)
        for (int32_t b = a + 1; b < c_end; ++b) {
          const float dx = xi - sx[b];
          const float dy = yi - sy[b];
          const float d2 = dx * dx + dy * dy;
          if (d2 <= interact_dist_sq) {
            process_general_pair(
                ia,
                sidx[b],
                dx,
                dy,
                d2,
                ri,
                bounce_enable ? sr[b] : 0.0f,
                link_enable,
                link_active,
                attract_enable,
                bounce_enable,
                max_links,
                link_check_sq,
                eff_link_dist_sq,
                link_dist_sq,
                link_opacity,
                inv_link_dist,
                attract_scale_x,
                attract_scale_y);
          }
        }

        // Forward neighbor cells
        for (int32_t n = 0; n < n_count; ++n) {
          const int32_t c2 = neighbors[n];
          const int32_t b_start = cell_start[c2];
          const int32_t b_end = cell_start[c2 + 1];
          for (int32_t b = b_start; b < b_end; ++b) {
            const float dx = xi - sx[b];
            const float dy = yi - sy[b];
            const float d2 = dx * dx + dy * dy;
            if (d2 <= interact_dist_sq) {
              process_general_pair(
                  ia,
                  sidx[b],
                  dx,
                  dy,
                  d2,
                  ri,
                  bounce_enable ? sr[b] : 0.0f,
                  link_enable,
                  link_active,
                  attract_enable,
                  bounce_enable,
                  max_links,
                  link_check_sq,
                  eff_link_dist_sq,
                  link_dist_sq,
                  link_opacity,
                  inv_link_dist,
                  attract_scale_x,
                  attract_scale_y);
            }
          }
        }
      }
    }
  }
}

} // extern "C"
