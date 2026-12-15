#include <memory>
#include "signalsmith-stretch.h"

using Processor = signalsmith::stretch::SignalsmithStretch<float>;

// Expose interleaved stereo slices directly to the planar template interface.
template <typename T> struct Stereo {
    T *samples;
    struct Channel {
        T *data;
        T &operator[](int i) const { return data[i * 2]; }
    };
    Channel operator[](int channel) const { return {samples + channel}; }
};

extern "C" Processor *aoi_stretch_new(int rate, float pitch, int *input, int *output) noexcept {
    try {
        auto p = std::make_unique<Processor>(42);
        p->presetDefault(2, rate);
        p->setTransposeSemitones(pitch);
        *input = p->inputLatency();
        *output = p->outputLatency();
        return p.release();
    } catch (...) {
        return nullptr;
    }
}

extern "C" int aoi_stretch_process(Processor *p, const float *in, int count,
                                    float *out, int frames) noexcept {
    try {
        p->process(Stereo<const float>{in}, count, Stereo<float>{out}, frames);
        return 0;
    } catch (...) {
        return -1;
    }
}

extern "C" void aoi_stretch_free(Processor *p) noexcept {
    delete p;
}
