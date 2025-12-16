import { NextRequest, NextResponse } from 'next/server'

interface PolygonPoint {
  lat: number
  lng: number
}

function calculatePolygonCenter(points: PolygonPoint[]): { lat: number; lng: number } {
  if (points.length === 0) {
    return { lat: 0, lng: 0 }
  }
  
  let sumLat = 0
  let sumLng = 0
  
  for (const point of points) {
    sumLat += point.lat
    sumLng += point.lng
  }
  
  return {
    lat: sumLat / points.length,
    lng: sumLng / points.length,
  }
}

function calculatePolygonArea(points: PolygonPoint[]): number {
  if (points.length < 3) return 0
  
  let area = 0
  const n = points.length
  
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    area += points[i].lng * points[j].lat
    area -= points[j].lng * points[i].lat
  }
  
  area = Math.abs(area) / 2
  
  // Convert to approximate square kilometers (rough approximation)
  const earthRadiusKm = 6371
  const areaKm2 = area * (Math.PI / 180) ** 2 * earthRadiusKm ** 2
  
  return areaKm2
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { polygon } = body

    if (!polygon || !polygon.path || !Array.isArray(polygon.path) || polygon.path.length < 3) {
      return NextResponse.json(
        { error: 'Invalid polygon. Must have at least 3 points.' },
        { status: 400 }
      )
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "AIzaSyCkkQXA08H7TVExJ7U54lN5ukVQ5yTp9eg"
    
    // Calculate center of polygon
    const center = calculatePolygonCenter(polygon.path)
    const areaKm2 = calculatePolygonArea(polygon.path)
    
    // Geocode the center point
    const geocodingUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${center.lat},${center.lng}&key=${apiKey}`
    const geocodeResponse = await fetch(geocodingUrl)
    
    if (!geocodeResponse.ok) {
      throw new Error(`Geocoding API error: ${geocodeResponse.statusText}`)
    }

    const geocodeData = await geocodeResponse.json()
    
    let locationName = 'Unknown Location'
    let country: string | null = null
    let administrativeArea: string | null = null
    let locality: string | null = null
    
    if (geocodeData.status === 'OK' && geocodeData.results.length > 0) {
      const result = geocodeData.results[0]
      const addressComponents = result.address_components || []
      locationName = result.formatted_address || 'Unknown Location'
      
      for (const component of addressComponents) {
        const types = component.types || []
        if (types.includes('country')) {
          country = component.long_name
        }
        if (types.includes('administrative_area_level_1')) {
          administrativeArea = component.long_name
        }
        if (types.includes('locality')) {
          locality = component.long_name
        }
      }
    }

    // Use AI to analyze the area
    const openaiApiKey = process.env.OPENAI_API_KEY
    if (!openaiApiKey) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured' },
        { status: 500 }
      )
    }

    const analysisPrompt = `You are a geography and location expert. Analyze the following location and provide a comprehensive overview:

Location: ${locationName}
${country ? `Country: ${country}` : ''}
${administrativeArea ? `Administrative Area: ${administrativeArea}` : ''}
${locality ? `Locality: ${locality}` : ''}
Center Coordinates: ${center.lat.toFixed(6)}°N, ${center.lng.toFixed(6)}°E
Approximate Area: ${areaKm2.toFixed(2)} km²
Number of Polygon Points: ${polygon.path.length}

Provide a detailed analysis covering:
1. Geographic location and context
2. Notable features, landmarks, or points of interest
3. Historical significance (if any)
4. Cultural or economic importance
5. Interesting facts about the area
6. Climate and terrain characteristics

Keep the response informative, engaging, and well-structured. Aim for 200-400 words.`

    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a knowledgeable geography and location expert. Provide detailed, accurate, and engaging information about locations around the world.',
          },
          {
            role: 'user',
            content: analysisPrompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      }),
    })

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text()
      console.error('OpenAI API error:', errorText)
      throw new Error('Failed to get AI analysis')
    }

    const aiData = await aiResponse.json()
    const analysis = aiData.choices[0]?.message?.content || 'Unable to generate analysis.'

    return NextResponse.json({
      locationName,
      country,
      administrativeArea,
      locality,
      center,
      areaKm2,
      analysis,
      polygonPoints: polygon.path.length,
      geocodingData: geocodeData,
    })
  } catch (error) {
    console.error('Error analyzing area:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
