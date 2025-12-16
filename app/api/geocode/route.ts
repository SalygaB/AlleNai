import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const lat = searchParams.get('lat');
    const lng = searchParams.get('lng');

    if (!lat || !lng) {
      return NextResponse.json(
        { error: 'Missing latitude or longitude' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "AIzaSyCkkQXA08H7TVExJ7U54lN5ukVQ5yTp9eg";

    const geocodingUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;
    
    const response = await fetch(geocodingUrl);
    if (!response.ok) {
      throw new Error(`Geocoding API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.status === 'ZERO_RESULTS') {
      return NextResponse.json({
        locationName: 'Unknown Location',
        country: null,
        administrativeArea: null,
        locality: null,
        geocodingData: data,
      });
    }

    if (data.status !== 'OK') {
      return NextResponse.json(
        { error: `Geocoding failed: ${data.status}` },
        { status: 400 }
      );
    }

    const result = data.results[0];
    const addressComponents = result.address_components || [];
    
    let country: string | null = null;
    let administrativeArea: string | null = null;
    let locality: string | null = null;
    let locationName: string = result.formatted_address || 'Unknown Location';

    for (const component of addressComponents) {
      const types = component.types || [];
      if (types.includes('country')) {
        country = component.long_name;
      }
      if (types.includes('administrative_area_level_1')) {
        administrativeArea = component.long_name;
      }
      if (types.includes('locality')) {
        locality = component.long_name;
      }
    }

    if (locality && country) {
      locationName = `${locality}, ${country}`;
    } else if (administrativeArea && country) {
      locationName = `${administrativeArea}, ${country}`;
    } else if (country) {
      locationName = country;
    }

    return NextResponse.json({
      locationName,
      country,
      administrativeArea,
      locality,
      geocodingData: data,
    });
  } catch (error) {
    console.error('Error geocoding location:', error);
    const errorMessage =
      error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
