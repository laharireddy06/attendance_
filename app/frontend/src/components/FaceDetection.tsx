import { forwardRef, useRef, useState, useEffect, useCallback, useImperativeHandle } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Camera, CameraOff, AlertTriangle } from 'lucide-react';

export interface FaceDetectionHandle {
  startCamera: () => Promise<void>;
  stopCamera: () => void;
}

interface FaceDetectionProps {
  onFaceDetected: (detected: boolean) => void;
  isActive: boolean;
  checkIntervalMs?: number;
  onCameraEnabled?: () => void;
  onError?: (message: string) => void;
}

const FaceDetection = forwardRef<FaceDetectionHandle, FaceDetectionProps>(
  ({ onFaceDetected, isActive, checkIntervalMs = 10000, onCameraEnabled, onError }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const faceDetectorRef = useRef<any>(null);
    const isAttemptingRef = useRef(false);
    const consecutiveNotDetectedRef = useRef(0);
    
    const [cameraReady, setCameraReady] = useState(false);
    const [faceStatus, setFaceStatus] = useState<'detecting' | 'detected' | 'not_detected' | 'error'>('detecting');
    const [lastCheck, setLastCheck] = useState<string>('--');
    const [checkCount, setCheckCount] = useState(0);
    const [presentCount, setPresentCount] = useState(0);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [distractionWarning, setDistractionWarning] = useState(false);
    const [warningCount, setWarningCount] = useState(0);

    const startCamera = useCallback(async () => {
      // Prevent concurrent attempts
      if (isAttemptingRef.current || cameraReady) {
        console.log('Camera already being attempted or ready, skipping...');
        return;
      }
      
      isAttemptingRef.current = true;
      setFaceStatus('detecting');
      setCameraError(null);
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const message = 'Camera access is not supported by your browser.';
        setFaceStatus('error');
        setCameraError(message);
        isAttemptingRef.current = false;
        onError?.(message);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
        });
        streamRef.current = stream;
        
        if (!videoRef.current) {
          console.error('Video element not found');
          stream.getTracks().forEach(t => t.stop());
          isAttemptingRef.current = false;
          return;
        }

        videoRef.current.srcObject = stream;
        
        // Wait a bit for the video stream to stabilize
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Now try to play
        try {
          await videoRef.current.play();
          
          if ('FaceDetector' in window) {
            faceDetectorRef.current = new (window as any).FaceDetector();
          } else {
            faceDetectorRef.current = null;
          }
          
          setCameraReady(true);
          onCameraEnabled?.();
          isAttemptingRef.current = false;
        } catch (playError: any) {
          console.error('Video playback failed:', playError?.message || playError);
          
          // Try once more after a delay
          await new Promise(resolve => setTimeout(resolve, 500));
          try {
            await videoRef.current.play();
            if ('FaceDetector' in window) {
              faceDetectorRef.current = new (window as any).FaceDetector();
            } else {
              faceDetectorRef.current = null;
            }
            setCameraReady(true);
            onCameraEnabled?.();
          } catch (retryError) {
            console.error('Video playback retry failed:', retryError);
            const message = 'Cannot start camera. Please ensure camera is not in use.';
            setFaceStatus('error');
            setCameraError(message);
            if (stream) {
              stream.getTracks().forEach(t => t.stop());
              streamRef.current = null;
            }
            onError?.(message);
          }
          isAttemptingRef.current = false;
        }
      } catch (err: any) {
        console.error('Camera access error:', err);
        const name = err?.name || 'UnknownError';
        const message =
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'Camera permission denied. Please allow camera access in browser settings.'
            : name === 'NotFoundError' || name === 'DevicesNotFoundError'
            ? 'No camera found. Please connect a camera.'
            : name === 'NotReadableError' || name === 'TrackStartError'
            ? 'Camera is in use by another application.'
            : 'Unable to access camera. Please check permissions.';
        setFaceStatus('error');
        setCameraError(message);
        onError?.(message);
        isAttemptingRef.current = false;
      }
    }, [cameraReady, onCameraEnabled, onError]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  useImperativeHandle(ref, () => ({
    startCamera,
    stopCamera,
  }), [startCamera, stopCamera]);

  // Simple face detection using the browser FaceDetector API if available,
  // otherwise fallback to a lightweight skin-tone region check.
  const detectFace = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !cameraReady) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let detected = false;

    if (faceDetectorRef.current) {
      try {
        const faces = await faceDetectorRef.current.detect(video);
        detected = Array.isArray(faces) && faces.length > 0;
      } catch (err) {
        console.warn('FaceDetector error, falling back to canvas analysis:', err);
        faceDetectorRef.current = null;
      }
    }

    if (!detected) {
      try {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const centerX = Math.floor(canvas.width * 0.25);
        const centerY = Math.floor(canvas.height * 0.15);
        const regionW = Math.floor(canvas.width * 0.5);
        const regionH = Math.floor(canvas.height * 0.6);

        const imageData = ctx.getImageData(centerX, centerY, regionW, regionH);
        const data = imageData.data;
        let skinPixels = 0;
        const totalPixels = data.length / 4;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          if (r > 95 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 15 && r - b > 15) {
            skinPixels++;
          }
        }

        const skinRatio = skinPixels / totalPixels;
        detected = skinRatio > 0.08;
      } catch (err) {
        console.error('Face detection rendering error:', err);
        const message = 'Unable to analyze the camera feed. Please try again.';
        setFaceStatus('error');
        setCameraError(message);
        onError?.(message);
        return;
      }
    }

    setCheckCount((prev) => prev + 1);
    if (detected) {
      setPresentCount((prev) => prev + 1);
      // Reset distraction counter when face is detected
      consecutiveNotDetectedRef.current = 0;
      setDistractionWarning(false);
    } else {
      // Increment counter for consecutive non-detections
      consecutiveNotDetectedRef.current += 1;
      
      // Show warning after 2 consecutive missed detections (20 seconds with 10s interval)
      if (consecutiveNotDetectedRef.current >= 2) {
        setDistractionWarning(true);
        setWarningCount((prev) => prev + 1);
      }
    }
    setFaceStatus(detected ? 'detected' : 'not_detected');
    setLastCheck(new Date().toLocaleTimeString());
    onFaceDetected(detected);
  }, [cameraReady, onFaceDetected, onError]);

  useEffect(() => {
    // Auto-start camera when isActive becomes true and camera not ready
    if (isActive && !cameraReady && !isAttemptingRef.current) {
      startCamera();
    }
  }, [isActive, cameraReady, startCamera]);

  useEffect(() => {
    // Only clean up on unmount, not when isActive changes
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!isActive || !cameraReady) return;

    // Initial check after 2 seconds
    const initialTimeout = setTimeout(detectFace, 2000);

    // Regular interval checks
    const interval = setInterval(detectFace, checkIntervalMs);

    return () => {
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, [isActive, cameraReady, checkIntervalMs, detectFace]);

  // Auto-dismiss distraction warning after 4 seconds if face is detected again
  useEffect(() => {
    if (!distractionWarning) return;

    const dismissTimer = setTimeout(() => {
      if (faceStatus === 'detected') {
        setDistractionWarning(false);
      }
    }, 4000);

    return () => clearTimeout(dismissTimer);
  }, [distractionWarning, faceStatus]);

  const statusColors = {
    detecting: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    detected: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    not_detected: 'bg-red-500/20 text-red-300 border-red-500/30',
    error: 'bg-red-500/20 text-red-300 border-red-500/30',
  };

  const statusLabels = {
    detecting: 'Initializing...',
    detected: 'Face Detected ✓',
    not_detected: 'Face Not Detected',
    error: 'Camera Error',
  };

  return (
    <div className="space-y-4">
      {/* Video Feed */}
      <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-slate-900 aspect-video">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          autoPlay
          muted
          playsInline
          crossOrigin="anonymous"
          style={{ transform: 'scaleX(-1)' }}
        />
        <canvas ref={canvasRef} className="hidden" />

        {!cameraReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
            <div className="text-center max-w-sm px-4">
              <Camera className="w-12 h-12 text-slate-500 mx-auto mb-3 animate-pulse" />
              <p className="text-slate-400 mb-2">Camera not enabled</p>
              {cameraError ? (
                <p className="text-red-300 mb-4 text-sm">{cameraError}</p>
              ) : (
                <p className="text-slate-400 mb-4">Click allow to enable camera access.</p>
              )}
              <Button onClick={startCamera} className="bg-blue-600 hover:bg-blue-500 text-white">
                <Camera className="w-4 h-4 mr-2" />
                Enable Camera
              </Button>
            </div>
          </div>
        )}

        {/* Status overlay */}
        {cameraReady && isActive && (
          <>
            <div className="absolute top-3 left-3">
              <Badge className={statusColors[faceStatus]}>{statusLabels[faceStatus]}</Badge>
            </div>
            <div className="absolute top-3 right-3">
              <div className="flex items-center gap-2 bg-slate-900/80 rounded-lg px-3 py-1.5">
                <div
                  className={`w-2 h-2 rounded-full ${faceStatus === 'detected' ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`}
                />
                <span className="text-xs text-slate-300">LIVE</span>
              </div>
            </div>

            {faceStatus === 'not_detected' && (
              <div className="absolute bottom-3 left-3 right-3">
                <div className="bg-red-500/20 border border-red-500/30 rounded-lg px-3 py-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  <span className="text-red-300 text-sm">Please face the camera</span>
                </div>
              </div>
            )}

            {distractionWarning && (
              <div className="absolute inset-0 flex items-center justify-center bg-red-900/60 backdrop-blur-sm rounded-xl">
                <div className="bg-red-950/95 border border-red-500 rounded-lg p-6 text-center max-w-sm mx-4 animate-pulse">
                  <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
                  <h3 className="text-red-200 font-bold text-lg mb-2">⚠️ Distraction Detected!</h3>
                  <p className="text-red-300 text-sm mb-3">You are looking away from the camera.</p>
                  <p className="text-red-400 text-xs">Please face the camera to continue.</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-center">
          <p className="text-xs text-slate-500 mb-1">Checks</p>
          <p className="text-lg font-bold text-white">{checkCount}</p>
        </div>
        <div className="bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-center">
          <p className="text-xs text-slate-500 mb-1">Present</p>
          <p className="text-lg font-bold text-emerald-400">{presentCount}</p>
        </div>
        <div className="bg-slate-800/60 border border-slate-700 rounded-lg p-3 text-center">
          <p className="text-xs text-slate-500 mb-1">Last Check</p>
          <p className="text-sm font-medium text-slate-300 truncate">{lastCheck}</p>
        </div>
        <div className={`border rounded-lg p-3 text-center ${warningCount > 0 ? 'bg-red-500/20 border-red-500/30' : 'bg-slate-800/60 border-slate-700'}`}>
          <p className="text-xs text-slate-500 mb-1">Distractions</p>
          <p className={`text-lg font-bold ${warningCount > 0 ? 'text-red-400' : 'text-slate-300'}`}>{warningCount}</p>
        </div>
      </div>
    </div>
  );
});

FaceDetection.displayName = 'FaceDetection';

export default FaceDetection;